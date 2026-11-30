#!/usr/bin/env python3
"""BARBER LINK Phase 1 server. Standard library only.

Run:  python3 server.py
Open: http://127.0.0.1:8080
"""

import json
import mimetypes
import os
import re
import sys
import time
import urllib.parse
from collections import defaultdict, deque
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import core
from core import ApiError

WEB_DIR = os.path.join(core.BASE, "web")
MAX_BODY = 64 * 1024
ROUTES = []
HITS = defaultdict(deque)

SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": (
        "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; "
        "connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
    ),
}


class Ctx:
    def __init__(self, conn, user, params, query, body, ip):
        self.conn, self.user, self.params, self.query, self.body, self.ip = conn, user, params, query, body, ip


def route(method, pattern, roles=None):
    """roles: None = public, 'any' = any signed-in user, or a tuple of allowed roles."""
    rx = re.compile("^" + re.sub(r":(\w+)", r"(?P<\1>[^/]+)", pattern) + "$")

    def deco(fn):
        ROUTES.append((method, rx, roles, fn))
        return fn

    return deco


def rate_limit(ip, bucket, limit, window=60):
    now = time.time()
    hits = HITS[(ip, bucket)]
    while hits and hits[0] < now - window:
        hits.popleft()
    if len(hits) >= limit:
        raise ApiError(429, "too_many_requests", "Too many requests. Wait a minute and try again.")
    hits.append(now)


def as_int(value, name="id"):
    try:
        return int(value)
    except (TypeError, ValueError):
        raise ApiError(400, "bad_" + name, "%s must be a whole number." % name)


MANAGERS = ("staff", "owner", "admin")
OWNERS = ("owner", "admin")


# ---------- public ----------

@route("GET", "/api/areas")
def areas(c):
    return [dict(r) for r in c.conn.execute("SELECT id, slug, name_en, name_ar, active FROM areas ORDER BY active DESC, id")]


@route("GET", "/api/time")
def server_time(c):
    return {"now": core.fmt(core.now_local())}


@route("GET", "/api/salons")
def salons(c):
    area = c.query.get("area", "madinaty")
    rows = c.conn.execute(
        "SELECT s.id, s.name_en, s.name_ar, s.address_en, s.address_ar, s.rating_x10, s.review_count, "
        "(SELECT MIN(price_egp) FROM services sv WHERE sv.salon_id = s.id AND sv.active = 1) AS from_price_egp "
        "FROM salons s JOIN areas a ON a.id = s.area_id WHERE a.slug = ? AND a.active = 1 AND s.active = 1 ORDER BY s.rating_x10 DESC",
        (area,))
    return [dict(r) for r in rows]


@route("GET", "/api/salons/:id")
def salon_detail(c):
    sid = as_int(c.params["id"])
    row = c.conn.execute(
        "SELECT s.id, s.name_en, s.name_ar, s.address_en, s.address_ar, s.rating_x10, s.review_count, s.open_time, s.close_time "
        "FROM salons s JOIN areas a ON a.id = s.area_id WHERE s.id = ? AND s.active = 1 AND a.active = 1", (sid,)).fetchone()
    if not row:
        raise ApiError(404, "salon_not_found", "Salon not found.")
    data = dict(row)
    data["services"] = [dict(r) for r in c.conn.execute(
        "SELECT id, name_en, name_ar, price_egp, minutes FROM services WHERE salon_id = ? AND active = 1 ORDER BY id", (sid,))]
    return data


@route("GET", "/api/slots")
def slots(c):
    return core.get_slots(c.conn, as_int(c.query.get("salon_id"), "salon_id"), c.query.get("date", ""))


@route("POST", "/api/leads")
def create_lead(c):
    rate_limit(c.ip, "lead", 10)
    lead_id, code = core.create_lead(c.conn, c.body, customer_id=c.user["id"] if c.user and c.user["role"] == "customer" else None)
    return {"code": code}


@route("POST", "/api/leads/track")
def track(c):
    rate_limit(c.ip, "track", 10)
    code = core.need_str(c.body, "code", 3, 20).upper()
    phone = core.clean_phone(c.body.get("phone"))
    row = c.conn.execute(core.LEAD_SELECT + "WHERE l.code = ? AND l.customer_phone = ?", (code, phone)).fetchone()
    if not row:
        raise ApiError(404, "not_found", "No booking matches this code and phone.")
    keys = ("code", "status", "scheduled_at", "price_egp", "payment_method", "salon_name_en", "salon_name_ar",
            "salon_address_en", "salon_address_ar", "service_name_en", "service_name_ar", "barber_name_en", "barber_name_ar")
    return {k: row[k] for k in keys}


@route("POST", "/api/auth/login")
def login(c):
    rate_limit(c.ip, "login", 10)
    token, user = core.login(c.conn, core.need_str(c.body, "email", 3, 120), core.need_str(c.body, "password", 1, 200))
    return {"token": token, "user": core.public_user(user)}


@route("POST", "/api/auth/logout", "any")
def logout(c):
    c.conn.execute("DELETE FROM sessions WHERE user_id = ?", (c.user["id"],))
    return {"ok": True}


@route("GET", "/api/me", "any")
def me(c):
    return core.public_user(c.user)


# ---------- salon and admin work on leads ----------

@route("GET", "/api/summary", MANAGERS)
def summary(c):
    return core.salon_summary(c.conn, c.user)


@route("GET", "/api/leads", MANAGERS)
def leads(c):
    sid = as_int(c.query["salon_id"], "salon_id") if c.query.get("salon_id") else None
    return core.list_leads(c.conn, c.user, c.query.get("status"), c.query.get("area"), sid)


@route("GET", "/api/leads/:id", MANAGERS)
def lead(c):
    return core.lead_detail(c.conn, c.user, as_int(c.params["id"]))


@route("POST", "/api/leads/:id/assign", MANAGERS)
def assign(c):
    core.assign_lead(c.conn, c.user, as_int(c.params["id"]), core.need_int(c.body, "barber_id"))
    return core.lead_detail(c.conn, c.user, as_int(c.params["id"]))


@route("POST", "/api/leads/:id/status", MANAGERS)
def status(c):
    core.set_status(c.conn, c.user, as_int(c.params["id"]), core.need_str(c.body, "status", 1, 20), core.opt_str(c.body, "note", 200))
    return core.lead_detail(c.conn, c.user, as_int(c.params["id"]))


@route("POST", "/api/leads/:id/notes", MANAGERS)
def note(c):
    core.add_note(c.conn, c.user, as_int(c.params["id"]), core.need_str(c.body, "note", 1, 300))
    return core.lead_detail(c.conn, c.user, as_int(c.params["id"]))


@route("POST", "/api/leads/:id/follow-ups", MANAGERS)
def follow_up(c):
    core.add_follow_up(c.conn, c.user, as_int(c.params["id"]), c.body.get("due_at"), core.need_str(c.body, "note", 1, 200))
    return core.lead_detail(c.conn, c.user, as_int(c.params["id"]))


@route("POST", "/api/follow-ups/:id/done", MANAGERS)
def follow_up_done(c):
    core.complete_follow_up(c.conn, c.user, as_int(c.params["id"]))
    return {"ok": True}


@route("GET", "/api/follow-ups", MANAGERS)
def follow_ups(c):
    return core.list_follow_ups(c.conn, c.user)


@route("GET", "/api/team", MANAGERS)
def team(c):
    scope = core.salon_scope(c.user)
    sid = scope if scope is not None else as_int(c.query.get("salon_id"), "salon_id")
    return {
        "barbers": [dict(r) for r in c.conn.execute("SELECT id, name_en, name_ar, active FROM barbers WHERE salon_id = ? ORDER BY id", (sid,))],
        "services": [dict(r) for r in c.conn.execute("SELECT id, name_en, name_ar, price_egp, minutes, active FROM services WHERE salon_id = ? ORDER BY id", (sid,))],
    }


def target_salon(c):
    scope = core.salon_scope(c.user)
    return scope if scope is not None else core.need_int(c.body, "salon_id")


@route("POST", "/api/team/barbers", OWNERS)
def add_barber(c):
    sid = target_salon(c)
    cur = c.conn.execute("INSERT INTO barbers (salon_id, name_en, name_ar) VALUES (?,?,?)",
                         (sid, core.need_str(c.body, "name_en", 2, 60), core.need_str(c.body, "name_ar", 2, 60)))
    core.audit(c.conn, c.user["id"], "barber_added", "barber", cur.lastrowid)
    return {"id": cur.lastrowid}


@route("POST", "/api/team/services", OWNERS)
def add_service(c):
    sid = target_salon(c)
    price = core.need_int(c.body, "price_egp")
    minutes = core.need_int(c.body, "minutes")
    if not (0 <= price <= 100000) or not (5 <= minutes <= 480):
        raise ApiError(400, "bad_service", "Price or minutes is out of range.")
    cur = c.conn.execute("INSERT INTO services (salon_id, name_en, name_ar, price_egp, minutes) VALUES (?,?,?,?,?)",
                         (sid, core.need_str(c.body, "name_en", 2, 60), core.need_str(c.body, "name_ar", 2, 60), price, minutes))
    core.audit(c.conn, c.user["id"], "service_added", "service", cur.lastrowid)
    return {"id": cur.lastrowid}


# ---------- admin only ----------

@route("GET", "/api/admin/overview", ("admin",))
def overview(c):
    by_area = [dict(r) for r in c.conn.execute(
        "SELECT a.id, a.slug, a.name_en, a.name_ar, a.active, "
        "(SELECT COUNT(*) FROM salons s WHERE s.area_id = a.id AND s.active = 1) AS salons, "
        "(SELECT COUNT(*) FROM leads l JOIN salons s ON s.id = l.salon_id WHERE s.area_id = a.id) AS leads "
        "FROM areas a ORDER BY a.active DESC, a.id")]
    return {"summary": core.salon_summary(c.conn, c.user), "areas": by_area}


@route("GET", "/api/admin/salons", ("admin",))
def admin_salons(c):
    return [dict(r) for r in c.conn.execute(
        "SELECT s.id, s.name_en, s.name_ar, s.phone, s.active, a.slug AS area_slug, "
        "(SELECT COUNT(*) FROM leads l WHERE l.salon_id = s.id) AS leads FROM salons s JOIN areas a ON a.id = s.area_id ORDER BY s.id")]


@route("POST", "/api/admin/salons", ("admin",))
def admin_add_salon(c):
    area_id = core.need_int(c.body, "area_id")
    if not c.conn.execute("SELECT 1 FROM areas WHERE id = ?", (area_id,)).fetchone():
        raise ApiError(404, "area_not_found", "Area not found.")
    phone = core.clean_phone(c.body["phone"]) if c.body.get("phone") else ""
    cur = c.conn.execute(
        "INSERT INTO salons (area_id, name_en, name_ar, address_en, address_ar, phone, created_at) VALUES (?,?,?,?,?,?,?)",
        (area_id, core.need_str(c.body, "name_en", 2, 80), core.need_str(c.body, "name_ar", 2, 80),
         core.opt_str(c.body, "address_en", 120), core.opt_str(c.body, "address_ar", 120), phone, core.now_utc_iso()))
    core.audit(c.conn, c.user["id"], "salon_added", "salon", cur.lastrowid)
    return {"id": cur.lastrowid}


@route("POST", "/api/admin/salons/:id/active", ("admin",))
def admin_salon_active(c):
    c.conn.execute("UPDATE salons SET active = ? WHERE id = ?", (1 if c.body.get("active") is True else 0, as_int(c.params["id"])))
    core.audit(c.conn, c.user["id"], "salon_active", "salon", as_int(c.params["id"]), str(c.body.get("active")))
    return {"ok": True}


@route("GET", "/api/admin/users", ("admin",))
def admin_users(c):
    return [dict(r) for r in c.conn.execute("SELECT id, role, name, email, phone, salon_id, active FROM users ORDER BY id")]


@route("POST", "/api/admin/users", ("admin",))
def admin_add_user(c):
    role = c.body.get("role")
    if role not in core.ROLES:
        raise ApiError(400, "bad_role", "Role is not valid.")
    password = core.need_str(c.body, "password", 10, 100)
    email = core.need_str(c.body, "email", 5, 120).lower()
    if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
        raise ApiError(400, "bad_email", "Email is not valid.")
    salon_id = c.body.get("salon_id")
    if role in ("staff", "owner"):
        if not isinstance(salon_id, int) or not c.conn.execute("SELECT 1 FROM salons WHERE id = ?", (salon_id,)).fetchone():
            raise ApiError(400, "salon_required", "Staff and owners need a valid salon_id.")
    else:
        salon_id = None
    if c.conn.execute("SELECT 1 FROM users WHERE email = ?", (email,)).fetchone():
        raise ApiError(409, "email_taken", "This email is already used.")
    phone = core.clean_phone(c.body["phone"]) if c.body.get("phone") else ""
    cur = c.conn.execute(
        "INSERT INTO users (role, name, email, phone, password_hash, salon_id, created_at) VALUES (?,?,?,?,?,?,?)",
        (role, core.need_str(c.body, "name", 2, 60), email, phone, core.hash_password(password), salon_id, core.now_utc_iso()))
    core.audit(c.conn, c.user["id"], "user_added", "user", cur.lastrowid, role)
    return {"id": cur.lastrowid}


@route("POST", "/api/admin/areas", ("admin",))
def admin_add_area(c):
    slug = core.need_str(c.body, "slug", 2, 40).lower()
    if not re.match(r"^[a-z0-9-]+$", slug):
        raise ApiError(400, "bad_slug", "Use lower case letters, numbers and dashes.")
    if c.conn.execute("SELECT 1 FROM areas WHERE slug = ?", (slug,)).fetchone():
        raise ApiError(409, "slug_taken", "This area already exists.")
    cur = c.conn.execute("INSERT INTO areas (slug, name_en, name_ar, active) VALUES (?,?,?,0)",
                         (slug, core.need_str(c.body, "name_en", 2, 60), core.need_str(c.body, "name_ar", 2, 60)))
    core.audit(c.conn, c.user["id"], "area_added", "area", cur.lastrowid)
    return {"id": cur.lastrowid}


@route("POST", "/api/admin/areas/:id/active", ("admin",))
def admin_area_active(c):
    c.conn.execute("UPDATE areas SET active = ? WHERE id = ?", (1 if c.body.get("active") is True else 0, as_int(c.params["id"])))
    core.audit(c.conn, c.user["id"], "area_active", "area", as_int(c.params["id"]), str(c.body.get("active")))
    return {"ok": True}


@route("GET", "/api/admin/audit", ("admin",))
def admin_audit(c):
    return [dict(r) for r in c.conn.execute(
        "SELECT a.id, a.action, a.entity, a.entity_id, a.detail, a.created_at, u.name AS actor "
        "FROM audit_log a LEFT JOIN users u ON u.id = a.actor_user_id ORDER BY a.id DESC LIMIT 200")]


# ---------- http ----------

class Handler(BaseHTTPRequestHandler):
    server_version = "BarberLink/1.0"
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt_, *args):
        sys.stderr.write("%s %s\n" % (self.address_string(), fmt_ % args))

    def do_GET(self):
        self.handle_request("GET")

    def do_POST(self):
        self.handle_request("POST")

    def do_HEAD(self):
        self.send_json(405, {"error": "method_not_allowed"})

    do_PUT = do_DELETE = do_PATCH = do_HEAD

    def send_json(self, status, payload):
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        for k, v in SECURITY_HEADERS.items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(raw)

    def handle_request(self, method):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path.startswith("/api/"):
            self.handle_api(method, parsed)
        elif method == "GET":
            self.handle_static(parsed.path)
        else:
            self.send_json(405, {"error": "method_not_allowed"})

    def handle_api(self, method, parsed):
        ip = self.client_address[0]
        try:
            body = {}
            if method == "POST":
                length = int(self.headers.get("Content-Length") or 0)
                if length > MAX_BODY:
                    raise ApiError(413, "too_large", "Request is too large.")
                raw = self.rfile.read(length) if length else b""
                if raw:
                    try:
                        body = json.loads(raw.decode("utf-8"))
                    except ValueError:
                        raise ApiError(400, "bad_json", "Body must be JSON.")
                    if not isinstance(body, dict):
                        raise ApiError(400, "bad_json", "Body must be a JSON object.")
            query = {k: v[0] for k, v in urllib.parse.parse_qs(parsed.query).items()}
            for m, rx, roles, fn in ROUTES:
                match = rx.match(parsed.path)
                if match and m == method:
                    break
            else:
                known = any(rx.match(parsed.path) for _, rx, _, _ in ROUTES)
                raise ApiError(405 if known else 404, "not_found", "No such endpoint.")
            conn = core.connect()
            try:
                auth = self.headers.get("Authorization", "")
                token = auth[7:] if auth.startswith("Bearer ") else ""
                user = core.user_from_token(conn, token)
                if roles is not None:
                    if user is None:
                        raise ApiError(401, "sign_in_required", "Sign in first.")
                    if roles != "any" and user["role"] not in roles:
                        raise ApiError(403, "forbidden", "Your role cannot do this.")
                result = fn(Ctx(conn, user, match.groupdict(), query, body, ip))
                conn.commit()
            except Exception:
                conn.rollback()
                raise
            finally:
                conn.close()
            self.send_json(200, result)
        except ApiError as e:
            self.send_json(e.status, {"error": e.code, "message": e.message})
        except Exception as e:  # never leak internals
            sys.stderr.write("ERROR %r\n" % (e,))
            self.send_json(500, {"error": "server_error", "message": "Something went wrong."})

    def handle_static(self, path):
        path = urllib.parse.unquote(path)
        if path in ("", "/"):
            path = "/index.html"
        full = os.path.realpath(os.path.join(WEB_DIR, path.lstrip("/")))
        if not full.startswith(os.path.realpath(WEB_DIR) + os.sep) or not os.path.isfile(full):
            return self.send_json(404, {"error": "not_found"})
        with open(full, "rb") as f:
            raw = f.read()
        ctype = mimetypes.guess_type(full)[0] or "application/octet-stream"
        self.send_response(200)
        self.send_header("Content-Type", ctype + ("; charset=utf-8" if ctype.startswith("text/") or ctype.endswith("json") or ctype.endswith("javascript") else ""))
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-cache")
        for k, v in SECURITY_HEADERS.items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(raw)


def main():
    import seed

    conn = core.connect()
    core.init_db(conn)
    seed.seed_if_empty(conn)
    conn.close()
    host = os.environ.get("BL_HOST", "127.0.0.1")
    port = int(os.environ.get("BL_PORT", "8080"))
    httpd = ThreadingHTTPServer((host, port), Handler)
    print("BARBER LINK running at http://%s:%d" % (host, port))
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
