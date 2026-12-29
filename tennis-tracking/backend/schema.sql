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

-- A two-hour session is under 1 MB; the limits only stop a row that cannot be one.
alter table public.sessions drop constraint if exists sessions_shape;
alter table public.sessions add constraint sessions_shape check (
  hash ~ '^[0-9a-f]{16}$' and jsonb_typeof(data) = 'object' and octet_length(data::text) <= 8000000);
alter table public.answers drop constraint if exists answers_shape;
alter table public.answers add constraint answers_shape check (
  hash ~ '^[0-9a-f]{16}$' and jsonb_typeof(data) = 'object' and octet_length(data::text) <= 1000000);
alter table public.live drop constraint if exists live_shape;
alter table public.live add constraint live_shape check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 20000);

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

alter table public.sessions enable row level security;
alter table public.answers enable row level security;
alter table public.live enable row level security;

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

-- Owner rights, because `authenticated` cannot touch auth.users. The rows go with it (on delete cascade).
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  delete from auth.users where id = auth.uid();
end $$;

-- Older projects hand out every right on new tables and functions; newer ones hand out none.
revoke all on public.sessions, public.answers, public.live from public, anon, authenticated;
grant select, insert, update, delete on public.sessions, public.answers, public.live to authenticated;
revoke all on function public.touch_updated_at(), public.delete_account() from public, anon, authenticated;
grant execute on function public.delete_account() to authenticated;

commit;

notify pgrst, 'reload schema';
