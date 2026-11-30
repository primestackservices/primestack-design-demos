"""Core of BARBER LINK Phase 1: database, passwords, validation and lead logic.

Standard library only. No outside package is needed to run this.
"""

import hashlib
import hmac
import os
import re
import secrets
import sqlite3
from datetime import datetime, timedelta, timezone

from adapters import notify
from adapters.payments import METHODS

try:
    from zoneinfo import ZoneInfo

    TZ = ZoneInfo("Africa/Cairo")
except Exception:  # no tz database on this machine: fall back to UTC+2
    TZ = timezone(timedelta(hours=2))

BASE = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.environ.get("BL_DB", os.path.join(BASE, "data", "barberlink.db"))

ROLES = ("customer", "staff", "owner", "provider", "admin")
CONSENT_VERSION = "2026-11-v1"
OPEN_STATUSES = ("new", "assigned", "confirmed")
TRANSITIONS = {
    "new": ("cancelled",),
    "assigned": ("confirmed", "done", "cancelled", "no_show"),
    "confirmed": ("done", "cancelled", "no_show"),
    "done": (),
    "cancelled": (),
    "no_show": (),
}
CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"


class ApiError(Exception):
    def __init__(self, status, code, message=""):
        super().__init__(message or code)
        self.status = status
        self.code = code
        self.message = message or code


# ---------- database ----------

def connect():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    return conn


def init_db(conn):
    with open(os.path.join(BASE, "schema.sql"), encoding="utf-8") as f:
        conn.executescript(f.read())
    conn.commit()


# ---------- time ----------

def now_local():
    return datetime.now(TZ).replace(tzinfo=None, second=0, microsecond=0)


def fmt(dt):
    return dt.strftime("%Y-%m-%dT%H:%M")


def parse_local(value):
    try:
        return datetime.strptime(value, "%Y-%m-%dT%H:%M")
    except (TypeError, ValueError):
        raise ApiError(400, "bad_datetime", "Use the format YYYY-MM-DDTHH:MM.")


def now_utc_iso():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


# ---------- passwords and sessions ----------

def hash_password(password):
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=2**14, r=8, p=1, dklen=32)
    return "scrypt$16384$8$1$%s$%s" % (salt.hex(), digest.hex())


def verify_password(password, stored):
    try:
        _, n, r, p, salt_hex, hash_hex = stored.split("$")
        digest = hashlib.scrypt(
            password.encode("utf-8"), salt=bytes.fromhex(salt_hex), n=int(n), r=int(r), p=int(p), dklen=32
        )
        return hmac.compare_digest(digest.hex(), hash_hex)
    except Exception:
        return False


_DUMMY_HASH = hash_password("not-a-real-password")


def new_session(conn, user_id, hours=12):
    token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(token.encode()).hexdigest()
    expires = (datetime.now(timezone.utc) + timedelta(hours=hours)).strftime("%Y-%m-%dT%H:%M:%SZ")
    conn.execute("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?,?,?)", (token_hash, user_id, expires))
    conn.execute("DELETE FROM sessions WHERE expires_at < ?", (now_utc_iso(),))
    return token


def user_from_token(conn, token):
    if not token:
        return None
    token_hash = hashlib.sha256(token.encode()).hexdigest()
    return conn.execute(
        "SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id "
        "WHERE s.token_hash = ? AND s.expires_at > ? AND u.active = 1",
        (token_hash, now_utc_iso()),
    ).fetchone()


def login(conn, email, password):
    user = conn.execute("SELECT * FROM users WHERE email = ? AND active = 1", (email.strip().lower(),)).fetchone()
    ok = verify_password(password, user["password_hash"] if user else _DUMMY_HASH)
    if not user or not ok:
        audit(conn, None, "login_failed", "user", None, email.strip().lower()[:80])
        raise ApiError(401, "bad_credentials", "Email or password is wrong.")
    audit(conn, user["id"], "login", "user", user["id"])
    return new_session(conn, user["id"]), user


def audit(conn, actor_id, action, entity="", entity_id=None, detail=""):
    conn.execute(
        "INSERT INTO audit_log (actor_user_id, action, entity, entity_id, detail, created_at) VALUES (?,?,?,?,?,?)",
        (actor_id, action, entity, entity_id, detail[:300], now_utc_iso()),
    )


def public_user(user):
    return {
        "id": user["id"], "role": user["role"], "name": user["name"],
        "email": user["email"], "salon_id": user["salon_id"],
    }


# ---------- validation ----------

PHONE_RX = re.compile(r"^(?:\+20|0020|20|0)?(1[0125]\d{8})$")


def clean_phone(value):
    digits = re.sub(r"[\s\-()]", "", str(value or ""))
    match = PHONE_RX.match(digits)
    if not match:
        raise ApiError(400, "bad_phone", "Use an Egyptian mobile number, for example 01012345678.")
    return "0" + match.group(1)


def need_str(data, key, lo=1, hi=100):
    value = data.get(key)
    if not isinstance(value, str):
        raise ApiError(400, "missing_" + key, "%s is required." % key)
    value = value.strip()
    if not (lo <= len(value) <= hi):
        raise ApiError(400, "bad_" + key, "%s must be %d to %d characters." % (key, lo, hi))
    return value


def need_int(data, key):
    value = data.get(key)
    if isinstance(value, bool) or not isinstance(value, int):
        raise ApiError(400, "bad_" + key, "%s must be a whole number." % key)
    return value


def opt_str(data, key, hi=300):
    value = data.get(key, "")
    if value is None:
        return ""
    if not isinstance(value, str) or len(value.strip()) > hi:
        raise ApiError(400, "bad_" + key, "%s is too long." % key)
    return value.strip()


# ---------- scoping ----------

def salon_scope(user):
    """Return the salon id this user may manage, or None for admin (all salons)."""
    if user["role"] == "admin":
        return None
    if user["role"] in ("staff", "owner") and user["salon_id"]:
        return user["salon_id"]
    raise ApiError(403, "forbidden", "This account cannot manage salons.")


# ---------- slots ----------

def get_slots(conn, salon_id, date_str):
    salon = conn.execute(
        "SELECT s.*, a.active AS area_active FROM salons s JOIN areas a ON a.id = s.area_id WHERE s.id = ?", (salon_id,)
    ).fetchone()
    if not salon or not salon["active"] or not salon["area_active"]:
        raise ApiError(404, "salon_not_found", "Salon not found.")
    try:
        day = datetime.strptime(date_str, "%Y-%m-%d").date()
    except (TypeError, ValueError):
        raise ApiError(400, "bad_date", "Use the format YYYY-MM-DD.")
    now = now_local()
    if day < now.date() or day > (now + timedelta(days=14)).date():
        raise ApiError(400, "date_out_of_range", "Pick a date within the next 14 days.")
    capacity = max(1, conn.execute(
        "SELECT COUNT(*) AS c FROM barbers WHERE salon_id = ? AND active = 1", (salon_id,)).fetchone()["c"])
    booked = {}
    for row in conn.execute(
        "SELECT scheduled_at, COUNT(*) AS c FROM leads WHERE salon_id = ? AND substr(scheduled_at,1,10) = ? "
        "AND status IN ('new','assigned','confirmed') GROUP BY scheduled_at", (salon_id, date_str)):
        booked[row["scheduled_at"]] = row["c"]
    open_h, open_m = map(int, salon["open_time"].split(":"))
    close_h, close_m = map(int, salon["close_time"].split(":"))
    cursor = datetime.combine(day, datetime.min.time()).replace(hour=open_h, minute=open_m)
    end = datetime.combine(day, datetime.min.time()).replace(hour=close_h, minute=close_m)
    earliest = now + timedelta(minutes=30)
    slots = []
    while cursor < end:
        stamp = fmt(cursor)
        slots.append({"time": cursor.strftime("%H:%M"), "available": cursor >= earliest and booked.get(stamp, 0) < capacity})
        cursor += timedelta(minutes=30)
    return slots


# ---------- leads ----------

LEAD_SELECT = (
    "SELECT l.*, s.name_en AS salon_name_en, s.name_ar AS salon_name_ar, s.address_en AS salon_address_en, "
    "s.address_ar AS salon_address_ar, a.slug AS area_slug, sv.name_en AS service_name_en, sv.name_ar AS service_name_ar, "
    "b.name_en AS barber_name_en, b.name_ar AS barber_name_ar "
    "FROM leads l JOIN salons s ON s.id = l.salon_id JOIN areas a ON a.id = s.area_id "
    "JOIN services sv ON sv.id = l.service_id LEFT JOIN barbers b ON b.id = l.assigned_barber_id "
)


def event(conn, lead_id, actor_id, type_, detail=""):
    conn.execute(
        "INSERT INTO lead_events (lead_id, actor_user_id, type, detail, created_at) VALUES (?,?,?,?,?)",
        (lead_id, actor_id, type_, detail[:300], now_utc_iso()),
    )


def new_code(conn):
    for _ in range(20):
        code = "BL-" + "".join(secrets.choice(CODE_ALPHABET) for _ in range(5))
        if not conn.execute("SELECT 1 FROM leads WHERE code = ?", (code,)).fetchone():
            return code
    raise ApiError(500, "code_failed", "Could not make a booking code.")


def create_lead(conn, data, customer_id=None):
    salon_id = need_int(data, "salon_id")
    service_id = need_int(data, "service_id")
    name = need_str(data, "name", 2, 60)
    phone = clean_phone(data.get("phone"))
    method = data.get("payment_method")
    if method not in METHODS:
        raise ApiError(400, "bad_payment_method", "Pick a payment method from the list.")
    if data.get("consent") is not True:
        raise ApiError(400, "consent_required", "You must agree to the data notice to book.")
    note = opt_str(data, "note", 300)
    when = parse_local(data.get("scheduled_at"))
    service = conn.execute("SELECT * FROM services WHERE id = ? AND salon_id = ? AND active = 1", (service_id, salon_id)).fetchone()
    if not service:
        raise ApiError(404, "service_not_found", "Service not found for this salon.")
    slots = get_slots(conn, salon_id, when.strftime("%Y-%m-%d"))
    match = [s for s in slots if s["time"] == when.strftime("%H:%M")]
    if not match or not match[0]["available"]:
        raise ApiError(409, "slot_unavailable", "This time is not available. Pick another.")
    stamp = now_utc_iso()
    code = new_code(conn)
    cur = conn.execute(
        "INSERT INTO leads (code, salon_id, service_id, customer_id, customer_name, customer_phone, scheduled_at, status, "
        "payment_method, price_egp, note, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
        (code, salon_id, service_id, customer_id, name, phone, fmt(when), "new", method, service["price_egp"], note, stamp, stamp),
    )
    lead_id = cur.lastrowid
    event(conn, lead_id, customer_id, "created", "Booking request received.")
    conn.execute(
        "INSERT INTO consents (lead_id, phone, purpose, text_version, granted_at) VALUES (?,?,?,?,?)",
        (lead_id, phone, "booking_and_follow_up", CONSENT_VERSION, stamp),
    )
    reminder = max(when - timedelta(hours=2), now_local())
    conn.execute(
        "INSERT INTO follow_ups (lead_id, kind, due_at, note) VALUES (?,?,?,?)",
        (lead_id, "reminder_before", fmt(reminder), "Remind the client before the visit."),
    )
    notify.enqueue(conn, "sms", phone, "BARBER LINK: request %s received. The salon will confirm soon." % code)
    salon = conn.execute("SELECT phone FROM salons WHERE id = ?", (salon_id,)).fetchone()
    if salon and salon["phone"]:
        notify.enqueue(conn, "sms", salon["phone"], "BARBER LINK: new booking request %s for %s." % (code, fmt(when)))
    return lead_id, code


def get_lead(conn, user, lead_id):
    row = conn.execute(LEAD_SELECT + "WHERE l.id = ?", (lead_id,)).fetchone()
    if not row:
        raise ApiError(404, "lead_not_found", "Lead not found.")
    scope = salon_scope(user)
    if scope is not None and row["salon_id"] != scope:
        raise ApiError(404, "lead_not_found", "Lead not found.")
    return row


def lead_detail(conn, user, lead_id):
    row = get_lead(conn, user, lead_id)
    data = dict(row)
    data["events"] = [dict(e) for e in conn.execute(
        "SELECT e.type, e.detail, e.created_at, u.name AS actor FROM lead_events e "
        "LEFT JOIN users u ON u.id = e.actor_user_id WHERE e.lead_id = ? ORDER BY e.id", (lead_id,))]
    data["follow_ups"] = [dict(f) for f in conn.execute(
        "SELECT id, kind, due_at, done_at, note FROM follow_ups WHERE lead_id = ? ORDER BY due_at", (lead_id,))]
    return data


def list_leads(conn, user, status=None, area=None, salon_id=None, limit=200):
    scope = salon_scope(user)
    sql, args = LEAD_SELECT + "WHERE 1=1 ", []
    if scope is not None:
        sql += "AND l.salon_id = ? "
        args.append(scope)
    elif salon_id:
        sql += "AND l.salon_id = ? "
        args.append(salon_id)
    if status == "open":
        sql += "AND l.status IN ('new','assigned','confirmed') "
    elif status in TRANSITIONS:
        sql += "AND l.status = ? "
        args.append(status)
    if area:
        sql += "AND a.slug = ? "
        args.append(area)
    sql += "ORDER BY l.scheduled_at LIMIT ?"
    args.append(max(1, min(limit, 500)))
    return [dict(r) for r in conn.execute(sql, args)]


def assign_lead(conn, user, lead_id, barber_id):
    lead = get_lead(conn, user, lead_id)
    if lead["status"] not in OPEN_STATUSES:
        raise ApiError(409, "lead_closed", "This lead is closed.")
    barber = conn.execute(
        "SELECT * FROM barbers WHERE id = ? AND salon_id = ? AND active = 1", (barber_id, lead["salon_id"])).fetchone()
    if not barber:
        raise ApiError(404, "barber_not_found", "Barber not found in this salon.")
    new_status = "assigned" if lead["status"] == "new" else lead["status"]
    conn.execute(
        "UPDATE leads SET assigned_barber_id = ?, status = ?, updated_at = ? WHERE id = ?",
        (barber_id, new_status, now_utc_iso(), lead_id),
    )
    event(conn, lead_id, user["id"], "assigned", "Assigned to %s." % barber["name_en"])
    audit(conn, user["id"], "lead_assigned", "lead", lead_id, "barber %d" % barber_id)


def set_status(conn, user, lead_id, status, note=""):
    lead = get_lead(conn, user, lead_id)
    if status == "assigned":
        raise ApiError(409, "use_assign", "Assign a barber to move a lead to assigned.")
    if status not in TRANSITIONS.get(lead["status"], ()):
        raise ApiError(409, "bad_transition", "Cannot move from %s to %s." % (lead["status"], status))
    if status in ("confirmed", "done") and not lead["assigned_barber_id"]:
        raise ApiError(409, "needs_barber", "Assign a barber first.")
    conn.execute("UPDATE leads SET status = ?, updated_at = ? WHERE id = ?", (status, now_utc_iso(), lead_id))
    event(conn, lead_id, user["id"], "status_" + status, note)
    audit(conn, user["id"], "lead_status", "lead", lead_id, status)
    if status == "confirmed":
        notify.enqueue(conn, "sms", lead["customer_phone"],
                       "BARBER LINK: booking %s is confirmed for %s." % (lead["code"], lead["scheduled_at"].replace("T", " ")))
    if status == "done":
        due = parse_local(lead["scheduled_at"]) + timedelta(days=1)
        conn.execute("INSERT INTO follow_ups (lead_id, kind, due_at, note) VALUES (?,?,?,?)",
                     (lead_id, "follow_up_after", fmt(due), "Ask the client how the visit went."))
    if status in ("cancelled", "no_show", "done"):
        conn.execute("UPDATE follow_ups SET done_at = ? WHERE lead_id = ? AND kind = 'reminder_before' AND done_at IS NULL",
                     (fmt(now_local()), lead_id))


def add_note(conn, user, lead_id, note):
    get_lead(conn, user, lead_id)
    event(conn, lead_id, user["id"], "note", note)


def add_follow_up(conn, user, lead_id, due_at, note):
    get_lead(conn, user, lead_id)
    due = parse_local(due_at)
    cur = conn.execute("INSERT INTO follow_ups (lead_id, kind, due_at, note) VALUES (?,?,?,?)",
                       (lead_id, "custom", fmt(due), note))
    event(conn, lead_id, user["id"], "follow_up_added", note)
    return cur.lastrowid


def complete_follow_up(conn, user, follow_up_id):
    row = conn.execute("SELECT * FROM follow_ups WHERE id = ?", (follow_up_id,)).fetchone()
    if not row:
        raise ApiError(404, "follow_up_not_found", "Follow-up not found.")
    get_lead(conn, user, row["lead_id"])
    conn.execute("UPDATE follow_ups SET done_at = ? WHERE id = ?", (fmt(now_local()), follow_up_id))
    event(conn, row["lead_id"], user["id"], "follow_up_done", row["note"])


def list_follow_ups(conn, user):
    scope = salon_scope(user)
    sql = ("SELECT f.id, f.kind, f.due_at, f.note, l.id AS lead_id, l.code, l.customer_name, l.customer_phone, "
           "l.scheduled_at, l.status, s.name_en AS salon_name_en, s.name_ar AS salon_name_ar "
           "FROM follow_ups f JOIN leads l ON l.id = f.lead_id JOIN salons s ON s.id = l.salon_id "
           "WHERE f.done_at IS NULL ")
    args = []
    if scope is not None:
        sql += "AND l.salon_id = ? "
        args.append(scope)
    sql += "ORDER BY f.due_at LIMIT 300"
    now = fmt(now_local())
    rows = []
    for r in conn.execute(sql, args):
        d = dict(r)
        d["due"] = d["due_at"] <= now
        rows.append(d)
    return rows


def salon_summary(conn, user):
    scope = salon_scope(user)
    where, args = ("", [])
    if scope is not None:
        where, args = (" AND salon_id = ?", [scope])
    today = now_local().strftime("%Y-%m-%d")
    counts = {s: 0 for s in TRANSITIONS}
    for r in conn.execute("SELECT status, COUNT(*) AS c FROM leads WHERE 1=1" + where + " GROUP BY status", args):
        counts[r["status"]] = r["c"]
    revenue = conn.execute(
        "SELECT COALESCE(SUM(price_egp),0) AS v FROM leads WHERE substr(scheduled_at,1,10) = ? "
        "AND status IN ('new','assigned','confirmed','done')" + where, [today] + args).fetchone()["v"]
    due = 0
    for f in list_follow_ups(conn, user):
        if f["due"]:
            due += 1
    return {"counts": counts, "follow_ups_due": due, "expected_today_egp": revenue}
