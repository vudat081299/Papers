-- Tennis Tracking: tables and rules of the server (docs/SPEC.md, section 8).
-- Paste all of it into the SQL Editor of Supabase and press Run. Running it again is safe and keeps the data.

begin;

create table if not exists public.sessions (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  session_id uuid        not null,
  started_at timestamptz not null,
  hash       text        not null,
  data       jsonb       not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, session_id)
);

create table if not exists public.answers (
  user_id    uuid        primary key default auth.uid() references auth.users (id) on delete cascade,
  hash       text        not null,
  data       jsonb       not null,
  updated_at timestamptz not null default now()
);

-- Sessions deleted while the account stays: no phone sends them again by itself, not even one that was set up anew.
create table if not exists public.removed_sessions (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  session_id uuid        not null,
  removed_at timestamptz not null default now(),
  primary key (user_id, session_id)
);

-- What the player corrects on the web page, one row for each stroke and field. The phone takes them over and sends the session again.
create table if not exists public.stroke_edits (
  user_id    uuid             not null default auth.uid(),
  session_id uuid             not null,
  stroke_id  text             not null,
  field      text             not null,
  value      text,
  was        text,
  t_s        double precision not null,
  edit_id    uuid             not null default gen_random_uuid(),
  updated_at timestamptz      not null default now(),
  taken_at   timestamptz,
  primary key (user_id, session_id, stroke_id, field),
  foreign key (user_id, session_id) references public.sessions (user_id, session_id) on delete cascade
);

-- One row per person, written over twice a second while a session is shown live.
create table if not exists public.live (
  user_id    uuid        primary key default auth.uid() references auth.users (id) on delete cascade,
  session_id uuid        not null,
  data       jsonb       not null,
  updated_at timestamptz not null default now()
);
-- Room on the page for the next version of the row, and cleaning by count: 20 % of one row would never be a useful rule.
alter table public.live set (fillfactor = 20, autovacuum_vacuum_scale_factor = 0, autovacuum_vacuum_threshold = 500,
  toast.autovacuum_vacuum_scale_factor = 0, toast.autovacuum_vacuum_threshold = 500);

-- A two-hour session of 1,000 strokes is about 1.3 MB of text here; the limits only stop a row that cannot be one.
alter table public.sessions drop constraint if exists sessions_shape;
alter table public.sessions add constraint sessions_shape check (
  hash ~ '^[0-9a-f]{16}$' and jsonb_typeof(data) = 'object' and octet_length(data::text) <= 3000000);
alter table public.answers drop constraint if exists answers_shape;
alter table public.answers add constraint answers_shape check (
  hash ~ '^[0-9a-f]{16}$' and jsonb_typeof(data) = 'object' and octet_length(data::text) <= 200000);
alter table public.live drop constraint if exists live_shape;
alter table public.live add constraint live_shape check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 20000);

alter table public.stroke_edits drop constraint if exists stroke_edits_shape;
alter table public.stroke_edits add constraint stroke_edits_shape check (
  octet_length(stroke_id) between 1 and 64 and field ~ '^[a-z_]{1,32}$' and t_s between -60 and 86400
  and coalesce(value, '') ~ '^[a-z_]{0,32}$' and coalesce(was, '') ~ '^[a-z_]{0,32}$');

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create or replace trigger sessions_touch before insert or update on public.sessions
  for each row execute function public.touch_updated_at();
create or replace trigger answers_touch before insert or update on public.answers
  for each row execute function public.touch_updated_at();
create or replace trigger live_touch before insert or update on public.live
  for each row execute function public.touch_updated_at();

-- One account cannot fill the whole project: 40 MB on disk are hundreds of sessions. A full account takes no new session, but the ones
-- it has may still be corrected, which makes a row a little longer: they have 5 MB more. After the row is written, because only then
-- is its size on disk known. An upsert of a session that is here already counts as an update.
create or replace function public.limit_sessions() returns trigger
language plpgsql set search_path = '' as $$
declare
  room constant int := case when tg_op = 'INSERT' then 40000000 else 45000000 end;
begin
  if tg_op = 'UPDATE' and pg_column_size(new.data) <= pg_column_size(old.data) then return null; end if;
  if (select sum(pg_column_size(data)) > room or count(*) > 5000 from public.sessions where user_id = new.user_id) then
    raise exception 'this account is full' using errcode = '23514';
  end if;
  return null;
end $$;

create or replace trigger sessions_limit after insert or update on public.sessions
  for each row execute function public.limit_sessions();

-- A session that is sent or deleted needs no live row any more; a row that nobody has written to for an hour goes too.
create or replace function public.end_live() returns trigger
language plpgsql set search_path = '' as $$
declare
  changed public.sessions := case when tg_op = 'DELETE' then old else new end;
begin
  delete from public.live where user_id = changed.user_id and (session_id = changed.session_id or updated_at < now() - interval '1 hour');
  return null;
end $$;

create or replace trigger sessions_end_live after insert or update or delete on public.sessions
  for each row execute function public.end_live();

-- A session is either here or remembered as removed, never both: a phone that sends one again clears its mark with the same request.
-- Owner rights, so that nobody can fill the table by hand. When the whole account goes, there is nobody left to remember it for.
create or replace function public.remember_removed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    delete from public.removed_sessions where user_id = new.user_id and session_id = new.session_id;
  elsif exists (select from auth.users where id = old.user_id) then
    insert into public.removed_sessions (user_id, session_id) values (old.user_id, old.session_id) on conflict do nothing;
    -- As many as an account may have sessions.
    delete from public.removed_sessions where user_id = old.user_id and session_id in (
      select session_id from public.removed_sessions where user_id = old.user_id order by removed_at desc offset 5000);
  end if;
  return null;
end $$;

create or replace trigger sessions_removed after insert or delete on public.sessions
  for each row execute function public.remember_removed();

create or replace function public.touch_edit() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- The phone only says that it has it; everything else is a new choice of the player.
  if tg_op = 'UPDATE' and new.taken_at is not null and new.taken_at is distinct from old.taken_at then
    new := old;
    new.taken_at := now();
  else
    new.edit_id := gen_random_uuid();
    new.updated_at := now();
    new.taken_at := null;
  end if;
  return new;
end $$;
create or replace trigger stroke_edits_touch before insert or update on public.stroke_edits
  for each row execute function public.touch_edit();

-- Only a new row counts: a full account may still change the edits it has.
create or replace function public.limit_edits() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select count(*) > 20000 from public.stroke_edits where user_id = new.user_id) then
    raise exception 'too many edits' using errcode = '23514';
  end if;
  return null;
end $$;
create or replace trigger stroke_edits_limit after insert on public.stroke_edits
  for each row execute function public.limit_edits();

alter table public.sessions enable row level security;
alter table public.answers enable row level security;
alter table public.live enable row level security;
alter table public.removed_sessions enable row level security;
alter table public.stroke_edits enable row level security;

-- (select auth.uid()) runs once per query, not once per row.
drop policy if exists "read own" on public.sessions;
drop policy if exists "add own" on public.sessions;
drop policy if exists "change own" on public.sessions;
drop policy if exists "delete own" on public.sessions;
create policy "read own" on public.sessions for select to authenticated using ((select auth.uid()) = user_id);
create policy "add own" on public.sessions for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "change own" on public.sessions for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "delete own" on public.sessions for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "read own" on public.answers;
drop policy if exists "add own" on public.answers;
drop policy if exists "change own" on public.answers;
drop policy if exists "delete own" on public.answers;
create policy "read own" on public.answers for select to authenticated using ((select auth.uid()) = user_id);
create policy "add own" on public.answers for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "change own" on public.answers for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "delete own" on public.answers for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "read own" on public.live;
drop policy if exists "add own" on public.live;
drop policy if exists "change own" on public.live;
drop policy if exists "delete own" on public.live;
create policy "read own" on public.live for select to authenticated using ((select auth.uid()) = user_id);
create policy "add own" on public.live for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "change own" on public.live for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "delete own" on public.live for delete to authenticated using ((select auth.uid()) = user_id);

-- Marks are written by the trigger alone; the phone takes back the one of a session that it deleted itself.
drop policy if exists "read own" on public.removed_sessions;
drop policy if exists "delete own" on public.removed_sessions;
create policy "read own" on public.removed_sessions for select to authenticated using ((select auth.uid()) = user_id);
create policy "delete own" on public.removed_sessions for delete to authenticated using ((select auth.uid()) = user_id);

-- Nobody deletes an edit: taking it back is an edit too, or the phone would not hear of it. The rows go with their session.
drop policy if exists "read own" on public.stroke_edits;
drop policy if exists "add own" on public.stroke_edits;
drop policy if exists "change own" on public.stroke_edits;
create policy "read own" on public.stroke_edits for select to authenticated using ((select auth.uid()) = user_id);
create policy "add own" on public.stroke_edits for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "change own" on public.stroke_edits for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Owner rights, because `authenticated` cannot touch auth.users. The rows go with it (on delete cascade).
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  delete from auth.users where id = auth.uid();
  -- The journal of the logins keeps the e-mail address. A project that does not let go of it must not keep the account.
  begin
    delete from auth.audit_log_entries where payload ->> 'actor_id' = auth.uid()::text;
  exception when insufficient_privilege or undefined_table then null;
  end;
end $$;

-- Older projects hand out every right on new tables and functions; newer ones hand out none.
revoke all on public.sessions, public.answers, public.live, public.removed_sessions, public.stroke_edits from public, anon, authenticated;
grant select, insert, update, delete on public.sessions, public.answers, public.live to authenticated;
grant select, delete on public.removed_sessions to authenticated;
grant select, insert, update on public.stroke_edits to authenticated;
revoke all on function public.touch_updated_at(), public.limit_sessions(), public.end_live(), public.remember_removed(),
  public.touch_edit(), public.limit_edits(), public.delete_account() from public, anon, authenticated;
grant execute on function public.delete_account() to authenticated;

commit;

notify pgrst, 'reload schema';
