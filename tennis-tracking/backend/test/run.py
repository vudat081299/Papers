#!/usr/bin/env python3
"""Checks schema.sql against the real Supabase Auth and PostgREST, on a Postgres of its own.

    python3 tennis-tracking/backend/test/run.py <folder>           run every check, then stop
    python3 tennis-tracking/backend/test/run.py <folder> --serve   keep it running, to try the web page with it

<folder> is outside the repo; it keeps the downloads (about 25 MB). Needs Linux on x86-64 and Postgres 15 or later in /usr/lib/postgresql.
"""

import argparse
import base64
import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

from local_server import KEY, SCHEMA, LocalServer

ONE, TWO = "11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"
THREE = "33333333-3333-4333-8333-333333333333"
MERGE = {"Prefer": "resolution=merge-duplicates,return=representation"}
bad = []


def check(name: str, got, want):
    print(("ok   " if got == want else "SAI  ") + name + ("" if got == want else f"\n     ra {got!r}\n     cần {want!r}"))
    if got != want:
        bad.append(name)


def call(server, method: str, path: str, body=None, token: str | None = None, headers: dict | None = None):
    """(status, JSON) of one request, as the app and the page send it."""
    head = {"apikey": KEY, "Content-Type": "application/json"} | (headers or {}) | ({"Authorization": f"Bearer {token}"} if token else {})
    request = urllib.request.Request(server.url + path, None if body is None else json.dumps(body).encode(), head, method=method)
    try:
        reply = urllib.request.urlopen(request, timeout=30)
    except urllib.error.HTTPError as error:
        reply = error
    text = reply.read()
    return reply.status, json.loads(text) if text else None


def row(session_id: str, digit: str, strokes: int = 0, **more) -> dict:
    return {"session_id": session_id, "started_at": "2026-12-01T10:00:00Z", "hash": digit * 16, "data": {"session_id": session_id, "strokes": [{}] * strokes}} | more


def accounts(server) -> tuple[dict, dict]:
    people = []
    for name in "ab":
        status, got = call(server, "POST", "/auth/v1/signup", {"email": f"{name}@example.com", "password": "matkhau-dai-1"})
        check(f"{name} đăng ký, vào được ngay", (status, bool(got.get("access_token"))), (200, True))
        people.append(got)
    wrong = call(server, "POST", "/auth/v1/token?grant_type=password", {"email": "a@example.com", "password": "sai-mat-khau"})
    check("sai mật khẩu", (wrong[0], wrong[1]["error_code"]), (400, "invalid_credentials"))
    status, a = call(server, "POST", "/auth/v1/token?grant_type=password", {"email": "a@example.com", "password": "matkhau-dai-1"})
    check("a đăng nhập", status, 200)
    status, fresh = call(server, "POST", "/auth/v1/token?grant_type=refresh_token", {"refresh_token": a["refresh_token"]})
    check("a làm mới token", (status, fresh["refresh_token"] != a["refresh_token"]), (200, True))
    return fresh, people[1]


def own_rows(server, a: str, b_user: str):
    path = "/rest/v1/sessions?on_conflict=user_id,session_id"
    check("a gửi buổi 1", call(server, "POST", path, row(ONE, "a"), a, MERGE)[0], 201)
    first = call(server, "GET", "/rest/v1/sessions?select=updated_at", token=a)[1][0]["updated_at"]
    status, got = call(server, "POST", path, row(ONE, "b", 3, updated_at="2001-01-01T00:00:00Z"), a, MERGE)
    check("gửi lại: sửa đúng dòng ấy", (status, len(got), got[0]["hash"], len(got[0]["data"]["strokes"])), (200, 1, "b" * 16, 3))
    check("updated_at do máy chủ ghi", got[0]["updated_at"] > first, True)
    check("gửi hai buổi một lần", call(server, "POST", path, [row(ONE, "b", 3), row(TWO, "c")], a, MERGE)[0], 201)
    check("a có đúng hai dòng", call(server, "GET", "/rest/v1/sessions?select=session_id,hash&order=session_id", token=a)[1],
          [{"session_id": ONE, "hash": "b" * 16}, {"session_id": TWO, "hash": "c" * 16}])
    answers = {"hash": "d" * 16, "data": {"trials": []}}
    for want in (201, 200):
        check(f"answers gửi lần {1 if want == 201 else 2}", call(server, "POST", "/rest/v1/answers?on_conflict=user_id", answers, a, MERGE)[0], want)
    shot = {"session_id": ONE, "data": {"v": 1, "state": "playing"}}
    for want in (201, 200):
        check(f"live ghi lần {1 if want == 201 else 2}", call(server, "POST", "/rest/v1/live?on_conflict=user_id", shot, a, MERGE)[0], want)
    first = call(server, "GET", "/rest/v1/live?select=updated_at", token=a)[1][0]["updated_at"]
    call(server, "POST", "/rest/v1/live?on_conflict=user_id", shot, a, MERGE)
    rows = call(server, "GET", "/rest/v1/live?select=session_id,updated_at", token=a)[1]
    check("live: một dòng, giờ đổi mỗi lần ghi", (len(rows), rows[0]["updated_at"] > first), (1, True))
    check("live quá lớn bị chặn", call(server, "POST", "/rest/v1/live?on_conflict=user_id", shot | {"data": {"x": "x" * 20_001}}, a, MERGE)[0], 400)
    check("a không ghi được dưới tên b", call(server, "POST", path, row(ONE, "e", user_id=b_user), a, MERGE)[0], 403)
    check("live: a không ghi được dưới tên b", call(server, "POST", "/rest/v1/live?on_conflict=user_id", shot | {"user_id": b_user}, a, MERGE)[0], 403)
    check("answers: a không ghi được dưới tên b", call(server, "POST", "/rest/v1/answers?on_conflict=user_id", answers | {"user_id": b_user}, a, MERGE)[0], 403)
    check("hash sai dạng bị chặn", call(server, "POST", path, row(ONE, "Z"), a, MERGE)[0], 400)
    check("dòng quá lớn bị chặn", call(server, "POST", path, row(ONE, "e") | {"data": {"x": "x" * 3_000_001}}, a, MERGE)[0], 400)



def full_account(server, a: str, user: str):
    """Text that does not compress, as big as one row may be."""
    server.sql(f"""alter table public.sessions disable trigger sessions_limit;
        insert into public.sessions (user_id, session_id, started_at, hash, data)
        select '{user}', gen_random_uuid(), now(), 'ffffffffffffffff',
               jsonb_build_object('x', (select string_agg(md5(random()::text || g || n), '') from generate_series(1, 60000) n))
        from generate_series(1, 32) g;
        alter table public.sessions enable trigger sessions_limit""")
    path = "/rest/v1/sessions?on_conflict=user_id,session_id"
    check("tài khoản đầy: buổi mới bị chặn", call(server, "POST", path, row("44444444-4444-4444-8444-444444444444", "a"), a, MERGE)[0], 400)
    check("tài khoản đầy: buổi đã có vẫn sửa được", call(server, "POST", path, row(ONE, "b", 3), a, MERGE)[0], 200)
    server.sql("delete from public.sessions where hash = 'ffffffffffffffff'")


def growing_account(server, a: str, user: str):
    """Small rows that grow afterwards, and very many tiny ones: neither gets past the limit."""
    server.sql(f"""insert into public.sessions (user_id, session_id, started_at, hash, data)
        select '{user}', gen_random_uuid(), now(), 'eeeeeeeeeeeeeeee', '{{}}' from generate_series(1, 30)""")
    ids = server.sql("select session_id from public.sessions where hash = 'eeeeeeeeeeeeeeee'").split()
    big = {"x": base64.b64encode(os.urandom(2_150_000)).decode()}
    codes = [call(server, "PATCH", f"/rest/v1/sessions?session_id=eq.{i}", {"data": big}, a)[0] for i in ids]
    check("dòng nhỏ lớn dần: tới giới hạn thì bị chặn", (codes[0], codes[-1]), (204, 400))
    size = int(server.sql(f"select sum(pg_column_size(data)) from public.sessions where user_id = '{user}'"))
    check("dòng nhỏ lớn dần: tài khoản không quá 45 MB", size <= 45_000_000, True)
    check("tài khoản đầy: thu nhỏ một dòng vẫn được", call(server, "PATCH", f"/rest/v1/sessions?session_id=eq.{ids[0]}", {"data": {}}, a)[0], 204)
    server.sql("delete from public.sessions where hash = 'eeeeeeeeeeeeeeee'")
    try:
        server.sql(f"""insert into public.sessions (user_id, session_id, started_at, hash, data)
            select '{user}', gen_random_uuid(), now(), 'dddddddddddddddd', '{{}}' from generate_series(1, 5001)""")
        held = False
    except RuntimeError:
        held = True
    check("quá nhiều dòng nhỏ: bị chặn", held, True)
    server.sql("delete from public.sessions where hash = 'dddddddddddddddd'")


def removed(server, a: str, b: str, b_user: str):
    """What was deleted is remembered until it is sent again, for its owner alone."""
    path, sent = "/rest/v1/sessions?on_conflict=user_id,session_id", "/rest/v1/removed_sessions"

    def marks(token: str) -> list:
        return [r["session_id"] for r in call(server, "GET", f"{sent}?select=session_id&order=session_id", token=token)[1]]

    server.sql("delete from public.removed_sessions")
    call(server, "POST", path, row(THREE, "a"), a, MERGE)
    check("buổi còn đó thì không có dấu", marks(a), [])
    call(server, "DELETE", f"/rest/v1/sessions?session_id=eq.{THREE}", token=a)
    check("xoá buổi: máy chủ nhớ", marks(a), [THREE])
    server.sql(SCHEMA.read_text(), user="postgres")
    check("chạy lại schema.sql: dấu còn nguyên", marks(a), [THREE])
    check("b không thấy dấu của a", marks(b), [])
    call(server, "DELETE", f"{sent}?session_id=eq.{THREE}", token=b)
    check("b không bỏ được dấu của a", marks(a), [THREE])
    for name, body in (("mình", {"session_id": TWO}), ("người khác", {"session_id": TWO, "user_id": b_user})):
        check(f"không tự ghi được dấu cho {name}", call(server, "POST", sent, body, a)[0], 403)
    check("không sửa được dấu", call(server, "PATCH", sent, {"session_id": TWO}, a)[0], 403)
    for method, body in (("GET", None), ("DELETE", None)):
        check(f"chưa đăng nhập: {method} removed_sessions bị từ chối", call(server, method, sent, body)[0], 401)
    call(server, "POST", path, row(THREE, "a"), b, MERGE)
    check("b gửi buổi cùng mã: dấu của a còn", marks(a), [THREE])
    call(server, "DELETE", f"/rest/v1/sessions?session_id=eq.{THREE}", token=b)
    check("gửi lại buổi: 201", call(server, "POST", path, row(THREE, "b"), a, MERGE)[0], 201)
    check("gửi lại buổi: hết dấu", (marks(a), marks(b)), ([], [THREE]))
    check("sửa buổi đang có: vẫn không có dấu", (call(server, "POST", path, row(THREE, "c"), a, MERGE)[0], marks(a)), (200, []))
    call(server, "DELETE", f"/rest/v1/sessions?session_id=eq.{THREE}", token=a)
    check("iPhone bỏ dấu của buổi nó tự xoá", (call(server, "DELETE", f"{sent}?session_id=eq.{THREE}", token=a)[0], marks(a)), (204, []))
    server.sql(f"insert into public.removed_sessions (user_id, session_id, removed_at) select '{b_user}', gen_random_uuid(), now() - interval '1 day' from generate_series(1, 5000)")
    call(server, "POST", path, row(TWO, "a"), b, MERGE)
    call(server, "DELETE", f"/rest/v1/sessions?session_id=eq.{TWO}", token=b)
    left = server.sql(f"select count(*), bool_or(session_id = '{TWO}') from public.removed_sessions where user_id = '{b_user}'")
    check("nhớ 5,000 buổi mới nhất", left, "5000|t")
    server.sql(f"delete from public.removed_sessions where user_id = '{b_user}'")


def live_ends(server, a: str):
    def left() -> list:
        return call(server, "GET", "/rest/v1/live?select=session_id", token=a)[1]

    def show(session_id: str):
        call(server, "POST", "/rest/v1/live?on_conflict=user_id", {"session_id": session_id, "data": {"v": 1}}, a, MERGE)

    path, other = "/rest/v1/sessions?on_conflict=user_id,session_id", THREE
    show(other)
    call(server, "POST", path, row(ONE, "b", 3), a, MERGE)
    check("live: gửi buổi khác thì còn", left(), [{"session_id": other}])
    server.sql("alter table public.live disable trigger live_touch; update public.live set updated_at = now() - interval '2 hours'; alter table public.live enable trigger live_touch")
    call(server, "POST", path, row(ONE, "b", 3), a, MERGE)
    check("live: dòng cũ quá một giờ thì mất", left(), [])
    show(other)
    call(server, "POST", path, row(other, "e"), a, MERGE)
    check("live: buổi đã gửi xong thì mất", left(), [])
    show(other)
    call(server, "DELETE", f"/rest/v1/sessions?session_id=eq.{other}", token=a)
    check("live: xoá buổi thì mất", left(), [])
    show(ONE)


def strangers(server, a: str, a_user: str, b: str, b_user: str):
    for name in ("sessions", "answers", "live"):
        mine = f"/rest/v1/{name}?user_id=eq.{a_user}"
        check(f"a không đổi được chủ của {name}", call(server, "PATCH", mine, {"user_id": b_user}, a)[0], 403)
        before = call(server, "GET", mine, token=a)[1]
        check(f"b không đọc được {name} của a", call(server, "GET", mine, token=b), (200, []))
        check(f"b không sửa được {name} của a", call(server, "PATCH", mine, {"data": {}}, b, {"Prefer": "return=representation"}), (200, []))
        check(f"b không xoá được {name} của a", call(server, "DELETE", mine, token=b, headers={"Prefer": "return=representation"}), (200, []))
        check(f"{name} của a còn nguyên", call(server, "GET", mine, token=a)[1], before)
        for method, body in (("GET", None), ("POST", {"data": {}}), ("PATCH", {"data": {}}), ("DELETE", None)):
            check(f"chưa đăng nhập: {method} {name} bị từ chối", call(server, method, mine, body)[0], 401)
    check("chưa đăng nhập: không gọi được delete_account", call(server, "POST", "/rest/v1/rpc/delete_account", {})[0], 401)
    for name in ("touch_updated_at", "end_live", "remember_removed"):
        check(f"không gọi được hàm trigger {name}", call(server, "POST", f"/rest/v1/rpc/{name}", {}, a)[0] in (403, 404), True)
    check("thiếu khoá công khai", call(server, "GET", "/rest/v1/sessions", headers={"apikey": ""})[0], 401)
    check("quyền trên các bảng", server.sql("select string_agg(distinct grantee || ' ' || privilege_type, ', ' order by grantee || ' ' || privilege_type) from "
          "information_schema.role_table_grants where table_schema = 'public' and grantee in ('anon', 'authenticated', 'PUBLIC')"),
          "authenticated DELETE, authenticated INSERT, authenticated SELECT, authenticated UPDATE")


def leaving(server, a: str, refresh: str, a_user: str, b: str):
    check("b gửi buổi cùng mã với a", call(server, "POST", "/rest/v1/sessions", row(ONE, "a"), b)[0], 201)
    check("a xoá một buổi", call(server, "DELETE", f"/rest/v1/sessions?session_id=eq.{TWO}", token=a)[0], 204)
    check("a có dấu của buổi đã xoá", server.sql(f"select count(*) > 0 from public.removed_sessions where user_id = '{a_user}'"), "t")
    check("a xoá tài khoản", call(server, "POST", "/rest/v1/rpc/delete_account", {}, a)[0], 204)
    left = server.sql(f"select (select count(*) from auth.users where id = '{a_user}'), (select count(*) from public.sessions where user_id = '{a_user}'), "
                      f"(select count(*) from public.answers where user_id = '{a_user}'), (select count(*) from public.live where user_id = '{a_user}'), (select count(*) from public.removed_sessions where user_id = '{a_user}'), (select count(*) from public.sessions), (select count(*) from auth.users)")
    check("a hết sạch, b còn nguyên", left, "0|0|0|0|0|1|1")
    check("nhật ký đăng nhập không còn email của a", server.sql(f"select count(*) from auth.audit_log_entries where payload::text like '%{a_user}%' or payload::text like '%a@example.com%'"), "0")
    check("token cũ của a không ghi lại được", call(server, "POST", "/rest/v1/sessions", row(ONE, "a"), a)[0], 409)
    check("a không làm mới token được nữa", call(server, "POST", "/auth/v1/token?grant_type=refresh_token", {"refresh_token": refresh})[0], 400)


def main():
    options = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    options.add_argument("folder", type=Path)
    options.add_argument("--serve", action="store_true")
    options.add_argument("--confirm-email", action="store_true", help="with --serve: a new account must open the link in its letter")
    options.add_argument("--token-seconds", type=int, default=3600)
    o = options.parse_args()
    with LocalServer(o.folder, confirm_email=o.serve and o.confirm_email, token_seconds=o.token_seconds) as server:
        if o.serve:
            print(json.dumps({"url": server.url, "key": KEY}), flush=True)
            seen = 0
            while True:
                time.sleep(0.3)
                for to, link in server.mail[seen:]:
                    print(f"thư tới {to}: {link}", flush=True)
                    seen += 1
        a, b = accounts(server)
        own_rows(server, a["access_token"], b["user"]["id"])
        full_account(server, a["access_token"], a["user"]["id"])
        growing_account(server, a["access_token"], a["user"]["id"])
        live_ends(server, a["access_token"])
        removed(server, a["access_token"], b["access_token"], b["user"]["id"])
        strangers(server, a["access_token"], a["user"]["id"], b["access_token"], b["user"]["id"])
        leaving(server, a["access_token"], a["refresh_token"], a["user"]["id"], b["access_token"])
    print(f"{len(bad)} phép kiểm sai" if bad else "mọi phép kiểm đúng")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass  # the way to stop --serve
