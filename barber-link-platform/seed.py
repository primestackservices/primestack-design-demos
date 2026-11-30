"""Sample data for Madinaty. All salon names, people and prices are made up.

Demo accounts use the password in BL_DEMO_PASSWORD. If the variable is not set,
a random password is made once and printed. Change or delete the demo users
before any real use.
"""

import os
import secrets
from datetime import timedelta

import core

AREAS = [
    ("madinaty", "Madinaty", "مدينتي", 1),
    ("new-cairo", "New Cairo (Fifth Settlement)", "القاهرة الجديدة (التجمع الخامس)", 0),
    ("el-shorouk", "El Shorouk", "الشروق", 0),
    ("new-capital", "New Administrative Capital", "العاصمة الإدارية الجديدة", 0),
]

SERVICES = [
    ("Haircut", "قص شعر", 150, 45),
    ("Beard trim", "تهذيب اللحية", 100, 20),
    ("Haircut and beard", "قص شعر مع لحية", 220, 60),
    ("Hot towel shave", "حلاقة بالمنشفة الساخنة", 130, 30),
    ("Hair treatment", "علاج الشعر", 400, 60),
]

SALONS = [
    ("Noor Barber Studio", "نور باربر ستوديو", "Group B8, Madinaty", "مجموعة B8، مدينتي", "01000000011", 49, 212, 1.0,
     [("Karim", "كريم"), ("Mostafa", "مصطفى")]),
    ("Sultan Grooming House", "بيت السلطان للعناية", "Near the Open Air Mall", "بالقرب من أوبن إير مول", "01000000012", 48, 148, 1.3,
     [("Adel", "عادل"), ("Ramy", "رامي")]),
    ("The Cut Room", "ذا كات روم", "Group B10, Madinaty", "مجموعة B10، مدينتي", "01000000013", 47, 96, 0.8,
     [("Hossam", "حسام")]),
]


def seed_if_empty(conn):
    if conn.execute("SELECT COUNT(*) AS c FROM areas").fetchone()["c"]:
        return
    password = os.environ.get("BL_DEMO_PASSWORD")
    generated = False
    if not password:
        password = secrets.token_urlsafe(12)
        generated = True
    stamp = core.now_utc_iso()
    for slug, en, ar, active in AREAS:
        conn.execute("INSERT INTO areas (slug, name_en, name_ar, active) VALUES (?,?,?,?)", (slug, en, ar, active))
    area_id = conn.execute("SELECT id FROM areas WHERE slug = 'madinaty'").fetchone()["id"]
    salon_ids = []
    for en, ar, addr_en, addr_ar, phone, rating, reviews, mult, barbers in SALONS:
        cur = conn.execute(
            "INSERT INTO salons (area_id, name_en, name_ar, address_en, address_ar, phone, rating_x10, review_count, created_at) "
            "VALUES (?,?,?,?,?,?,?,?,?)", (area_id, en, ar, addr_en, addr_ar, phone, rating, reviews, stamp))
        sid = cur.lastrowid
        salon_ids.append(sid)
        for b_en, b_ar in barbers:
            conn.execute("INSERT INTO barbers (salon_id, name_en, name_ar) VALUES (?,?,?)", (sid, b_en, b_ar))
        for s_en, s_ar, price, minutes in SERVICES:
            conn.execute("INSERT INTO services (salon_id, name_en, name_ar, price_egp, minutes) VALUES (?,?,?,?,?)",
                         (sid, s_en, s_ar, int(round(price * mult / 10.0)) * 10, minutes))
    users = [
        ("admin", "Platform Admin", "admin@barberlink.test", None),
        ("owner", "Noor Owner", "owner@noor.test", salon_ids[0]),
        ("staff", "Noor Reception", "staff@noor.test", salon_ids[0]),
        ("owner", "Sultan Owner", "owner@sultan.test", salon_ids[1]),
    ]
    hashed = core.hash_password(password)
    for role, name, email, sid in users:
        conn.execute("INSERT INTO users (role, name, email, password_hash, salon_id, created_at) VALUES (?,?,?,?,?,?)",
                     (role, name, email, hashed, sid, stamp))
    tomorrow = (core.now_local() + timedelta(days=1)).strftime("%Y-%m-%d")
    first_service = conn.execute("SELECT id FROM services WHERE salon_id = ? ORDER BY id", (salon_ids[0],)).fetchall()
    samples = [
        ("Ahmed K.", "01012345678", first_service[2]["id"], "12:00", "cash_at_salon"),
        ("Omar S.", "01112345678", first_service[0]["id"], "14:00", "mobile_wallet"),
        ("Youssef M.", "01212345678", first_service[1]["id"], "16:30", "cash_at_salon"),
    ]
    lead_ids = []
    for name, phone, service_id, time_, method in samples:
        lead_id, _ = core.create_lead(conn, {
            "salon_id": salon_ids[0], "service_id": service_id, "name": name, "phone": phone,
            "payment_method": method, "consent": True, "scheduled_at": "%sT%s" % (tomorrow, time_)})
        lead_ids.append(lead_id)
    admin = conn.execute("SELECT * FROM users WHERE role = 'admin'").fetchone()
    karim = conn.execute("SELECT id FROM barbers WHERE salon_id = ? ORDER BY id", (salon_ids[0],)).fetchone()["id"]
    core.assign_lead(conn, admin, lead_ids[1], karim)
    core.assign_lead(conn, admin, lead_ids[2], karim)
    core.set_status(conn, admin, lead_ids[2], "confirmed")
    conn.commit()
    if generated:
        print("Demo password (shown once): %s" % password)
    print("Demo accounts: admin@barberlink.test, owner@noor.test, staff@noor.test, owner@sultan.test")
