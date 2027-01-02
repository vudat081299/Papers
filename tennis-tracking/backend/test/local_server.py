"""A Supabase of our own on this machine: Postgres, Supabase Auth and PostgREST behind one address, and a mailbox that keeps every letter."""

from __future__ import annotations

import http.client
import os
import re
import shutil
import socket
import socketserver
import subprocess
import sys
import tarfile
import tempfile
import threading
import time
import urllib.error
import urllib.request
from email import message_from_bytes, policy
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

KEY = "sb_publishable_local-test-only"
SECRET = "local-test-only-secret-of-at-least-32-characters"
GITHUB = "https://github.com"
AUTH = f"{GITHUB}/supabase/auth/releases/download/v2.190.0/auth-v2.190.0-x86.tar.gz"
REST = f"{GITHUB}/PostgREST/postgrest/releases/download/v14.3/postgrest-v14.3-linux-static-x86-64.tar.xz"
SCHEMA = Path(__file__).resolve().parents[1] / "schema.sql"

# What a hosted project has before schema.sql: `postgres` is not a superuser there, and old projects grant everything on new tables.
ROLES = """
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create role postgres login createrole bypassrls;
create role authenticator login noinherit; grant anon, authenticated, service_role to authenticator;
create role supabase_auth_admin login createrole; create schema auth authorization supabase_auth_admin;
alter role supabase_auth_admin set search_path = auth;
grant all on schema public to postgres; grant usage on schema public to anon, authenticated;
alter default privileges for role postgres in schema public grant all on tables to anon, authenticated;
alter default privileges for role postgres in schema public grant all on functions to anon, authenticated;
"""
AFTER_AUTH = """
grant usage on schema auth to postgres, anon, authenticated;
grant all on all tables in schema auth to postgres;
"""


class LocalServer:
    """`folder` keeps the two downloads and the logs; the database lives in a temporary directory. Ports: `port` and the four after it."""

    def __init__(self, folder: Path, port: int = 54321, site: str = "http://127.0.0.1:8000/pages/tennis-dashboard.html",
                 confirm_email: bool = False, token_seconds: int = 3600):
        self.folder, self.port, self.site = folder.resolve(), port, site
        self.confirm_email, self.token_seconds = confirm_email, token_seconds
        self.url, self.mail, self.running, self.servers = f"http://127.0.0.1:{port}", [], [], []
        self.bin = max(Path("/usr/lib/postgresql").glob("*/bin"), key=lambda p: int(p.parent.name))
        self.home = tempfile.TemporaryDirectory(prefix="tennis-pg-")

    def __enter__(self):
        try:
            self._start()
        except BaseException:
            self._tell()
            self.__exit__()
            raise
        return self

    def __exit__(self, *_):
        for server in self.servers:
            server.shutdown()
        for process in reversed(self.running):
            process.terminate()
            process.wait(20)
        self.home.cleanup()

    def _tell(self):
        """What the servers said last, for whoever reads only the output of this run."""
        for name in ("postgres", "auth", "rest"):
            log = self.folder / f"{name}.log"
            if log.exists():
                print(f"--- {log.name}", *log.read_text(encoding="utf-8", errors="replace").splitlines()[-15:], sep="\n", file=sys.stderr)

    def sql(self, text: str, user: str = "supabase_admin") -> str:
        done = subprocess.run([self.bin / "psql", "-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1", "-h", "127.0.0.1",
                               "-p", str(self.port + 1), "-U", user, "local"], input=text, capture_output=True, text=True)
        if done.returncode:
            raise RuntimeError(done.stderr.strip())
        return done.stdout.strip()

    def _start(self):
        for port in range(self.port, self.port + 5):  # else the checks would talk to whatever is already there
            with socket.socket() as probe:
                if probe.connect_ex(("127.0.0.1", port)) == 0:
                    raise RuntimeError(f"port {port} is in use; is another --serve still running?")
        auth, rest = self._program(AUTH, "auth"), self._program(REST, "postgrest")
        self._postgres()
        self.sql(ROLES)
        env = self._auth_settings()
        subprocess.run([auth, "migrate"], cwd=auth.parent, env=env, check=True, capture_output=True)
        self.sql(AFTER_AUTH)
        for _ in range(2):  # twice: running it again must be harmless
            self.sql(SCHEMA.read_text(encoding="utf-8"), user="postgres")
        self._spawn([auth, "serve"], "auth", cwd=auth.parent, env=env)
        self._spawn([rest], "rest", env=os.environ | {
            "PGRST_DB_URI": self._db("authenticator"), "PGRST_DB_SCHEMAS": "public", "PGRST_DB_ANON_ROLE": "anon",
            "PGRST_DB_MAX_ROWS": "1000", "PGRST_JWT_SECRET": SECRET, "PGRST_SERVER_PORT": str(self.port + 3)})
        self._serve(socketserver.ThreadingTCPServer, self.port + 4, _mailbox(self.mail))
        self._serve(ThreadingHTTPServer, self.port, _gateway({"/auth/v1": self.port + 2, "/rest/v1": self.port + 3}))
        self._wait("/auth/v1/health")
        self._wait("/rest/v1/sessions?limit=0", {401})

    def _program(self, url: str, name: str) -> Path:
        home = self.folder / url.rsplit("/", 1)[1]
        if not (home / name).exists():
            home.mkdir(parents=True, exist_ok=True)
            archive = home / "download"
            with urllib.request.urlopen(url) as reply, open(archive, "wb") as out:
                shutil.copyfileobj(reply, out)
            with tarfile.open(archive) as tar:
                tar.extractall(home, filter="data")
            archive.unlink()
        return home / name

    def _postgres(self):
        user = {}
        if os.geteuid() == 0:  # Postgres refuses to run as root
            shutil.chown(self.home.name, "postgres", "postgres")
            user = {"user": "postgres", "group": "postgres"}
        data = Path(self.home.name) / "data"
        subprocess.run([self.bin / "initdb", "-D", data, "-U", "supabase_admin", "-A", "trust", "-E", "UTF8", "--locale=C"],
                       check=True, capture_output=True, cwd="/", **user)
        self._spawn([self.bin / "postgres", "-D", data, "-p", str(self.port + 1), "-k", "", "-c", "listen_addresses=127.0.0.1"],
                    "postgres", cwd="/", **user)
        ready = [self.bin / "pg_isready", "-q", "-h", "127.0.0.1", "-p", str(self.port + 1)]
        until(lambda: subprocess.run(ready).returncode == 0, "Postgres")
        subprocess.run([self.bin / "createdb", "-h", "127.0.0.1", "-p", str(self.port + 1), "-U", "supabase_admin", "local"], check=True)

    def _auth_settings(self) -> dict:
        return os.environ | {
            "GOTRUE_DB_DRIVER": "postgres", "GOTRUE_DB_DATABASE_URL": self._db("supabase_auth_admin"), "DB_NAMESPACE": "auth",
            "GOTRUE_API_HOST": "127.0.0.1", "PORT": str(self.port + 2), "API_EXTERNAL_URL": f"{self.url}/auth/v1",
            "GOTRUE_SITE_URL": self.site, "GOTRUE_URI_ALLOW_LIST": self.site,
            "GOTRUE_JWT_SECRET": SECRET, "GOTRUE_JWT_AUD": "authenticated", "GOTRUE_JWT_DEFAULT_GROUP_NAME": "authenticated",
            "GOTRUE_JWT_ADMIN_ROLES": "service_role", "GOTRUE_JWT_EXP": str(self.token_seconds),
            "GOTRUE_EXTERNAL_EMAIL_ENABLED": "true", "GOTRUE_MAILER_AUTOCONFIRM": str(not self.confirm_email).lower(),
            "GOTRUE_MAILER_URLPATHS_RECOVERY": "/auth/v1/verify", "GOTRUE_MAILER_URLPATHS_CONFIRMATION": "/auth/v1/verify",
            "GOTRUE_SMTP_HOST": "127.0.0.1", "GOTRUE_SMTP_PORT": str(self.port + 4), "GOTRUE_SMTP_ADMIN_EMAIL": "no-reply@example.com",
            "GOTRUE_SMTP_MAX_FREQUENCY": "1s", "GOTRUE_RATE_LIMIT_EMAIL_SENT": "1000", "GOTRUE_PASSWORD_MIN_LENGTH": "6",
        }

    def _db(self, user: str) -> str:
        return f"postgres://{user}@127.0.0.1:{self.port + 1}/local?sslmode=disable"

    def _spawn(self, command: list, name: str, **options):
        with open(self.folder / f"{name}.log", "wb") as log:
            self.running.append(subprocess.Popen(command, stdout=log, stderr=log, **options))

    def _serve(self, kind, port: int, handler):
        kind.allow_reuse_address, kind.daemon_threads = True, True
        server = kind(("127.0.0.1", port), handler)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.servers.append(server)

    def _wait(self, path: str, good=frozenset({200})):
        def answers():
            try:
                urllib.request.urlopen(urllib.request.Request(self.url + path, headers={"apikey": KEY}), timeout=2)
                return 200 in good
            except urllib.error.HTTPError as error:
                return error.code in good
            except OSError:
                return False
        until(answers, path)


def until(ready, what: str, seconds: float = 40):
    end = time.monotonic() + seconds
    while not ready():
        if time.monotonic() > end:
            raise RuntimeError(f"{what} did not start")
        time.sleep(0.2)


def _gateway(routes: dict[str, int]):
    """The front door of a project: no call without the public key, one address for both services, any web page may ask."""

    class Gateway(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def handle_any(self):
            body = self.rfile.read(int(self.headers.get("Content-Length") or 0))
            route = next((r for r in routes if self.path.startswith(r + "/")), None)
            if self.command == "OPTIONS":
                return self.reply(204, [], b"")
            if route is None:
                return self.reply(404, [], b"{}")
            if self.headers.get("apikey") != KEY and not self.path.startswith("/auth/v1/verify"):
                return self.reply(401, [("Content-Type", "application/json")], b'{"message":"No API key found in request"}')
            headers = {k: v for k, v in self.headers.items() if k.lower() not in ("host", "apikey", "connection", "content-length")}
            upstream = http.client.HTTPConnection("127.0.0.1", routes[route], timeout=30)
            try:
                upstream.request(self.command, self.path[len(route):], body or None, headers)
                answer = upstream.getresponse()
                kept = [(k, v) for k, v in answer.getheaders() if k.lower() not in ("transfer-encoding", "connection", "content-length", "date", "server")
                        and not k.lower().startswith("access-control-")]
                self.reply(answer.status, kept, answer.read())
            except OSError:
                self.reply(502, [], b"{}")
            finally:
                upstream.close()

        def reply(self, status: int, headers: list, body: bytes):
            self.send_response(status)
            for name, value in headers + [("Access-Control-Allow-Origin", "*"), ("Access-Control-Allow-Methods", "*"),
                                          ("Access-Control-Allow-Headers", self.headers.get("Access-Control-Request-Headers") or "*")]:
                self.send_header(name, value)
            if status != 204:
                self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        do_GET = do_POST = do_PUT = do_PATCH = do_DELETE = do_OPTIONS = handle_any

        def log_message(self, *_):
            pass

    return Gateway


def _mailbox(mail: list):
    """Just enough SMTP to take a letter; keeps `(to, first link)`."""

    class Mailbox(socketserver.StreamRequestHandler):
        def handle(self):
            to = ""
            self.wfile.write(b"220 local\r\n")
            while line := self.rfile.readline():
                word = line[:4].upper()
                if word == b"RCPT":
                    to = line.decode().split("<")[1].split(">")[0]
                if word == b"DATA":
                    self.wfile.write(b"354 go\r\n")
                    raw = b""
                    while (part := self.rfile.readline()) not in (b".\r\n", b""):
                        raw += part
                    text = message_from_bytes(raw, policy=policy.default).get_body(("html", "plain")).get_content()
                    mail.append((to, re.search(r'href="([^"]+)"', text)[1].replace("&amp;", "&")))
                self.wfile.write(b"221 bye\r\n" if word == b"QUIT" else b"250 ok\r\n")
                if word == b"QUIT":
                    return

    return Mailbox
