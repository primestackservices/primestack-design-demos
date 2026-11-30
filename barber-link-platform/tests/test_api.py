"""End-to-end API tests. Run:  python3 -m unittest discover -s tests -v"""

import json
import os
import sys
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from datetime import timedelta
from http.server import ThreadingHTTPServer

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

TMP = tempfile.mkdtemp()
os.environ["BL_DB"] = os.path.join(TMP, "test.db")
os.environ["BL_DEMO_PASSWORD"] = "CHANGE-ME-before-deploy"

import core  # noqa: E402
import seed  # noqa: E402
import server  # noqa: E402

PASSWORD = "CHANGE-ME-before-deploy"


def call(base, method, path, body=None, token=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(base + path, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode())


class ApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        conn = core.connect()
        core.init_db(conn)
        seed.seed_if_empty(conn)
        conn.close()
        cls.httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        cls.base = "http://127.0.0.1:%d" % cls.httpd.server_address[1]
        threading.Thread(target=cls.httpd.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()

    def setUp(self):
        server.HITS.clear()

    def token(self, email):
        status, data = call(self.base, "POST", "/api/auth/login", {"email": email, "password": PASSWORD})
        self.assertEqual(status, 200)
        return data["token"]

    def free_slot(self, salon_id=1, days=3):
        day = (core.now_local() + timedelta(days=days)).strftime("%Y-%m-%d")
        status, slots = call(self.base, "GET", "/api/slots?salon_id=%d&date=%s" % (salon_id, day))
        self.assertEqual(status, 200)
        free = [s for s in slots if s["available"]]
        self.assertTrue(free)
        return "%sT%s" % (day, free[-1]["time"])

    def booking(self, **over):
        body = {"salon_id": 1, "service_id": 1, "name": "Test Client", "phone": "010 1234 5678",
                "payment_method": "cash_at_salon", "consent": True, "scheduled_at": self.free_slot()}
        body.update(over)
        return call(self.base, "POST", "/api/leads", body)

    def test_public_browse(self):
        status, salons = call(self.base, "GET", "/api/salons?area=madinaty")
        self.assertEqual(status, 200)
        self.assertEqual(len(salons), 3)
        status, one = call(self.base, "GET", "/api/salons/1")
        self.assertEqual(status, 200)
        self.assertEqual(len(one["services"]), 5)
        status, none = call(self.base, "GET", "/api/salons?area=new-cairo")
        self.assertEqual(none, [])

    def test_booking_needs_consent_and_valid_phone(self):
        status, data = self.booking(consent=False)
        self.assertEqual((status, data["error"]), (400, "consent_required"))
        status, data = self.booking(phone="12345")
        self.assertEqual((status, data["error"]), (400, "bad_phone"))
        status, data = self.booking(payment_method="bitcoin")
        self.assertEqual((status, data["error"]), (400, "bad_payment_method"))

    def test_full_lead_flow(self):
        status, data = self.booking(scheduled_at=self.free_slot(days=5))
        self.assertEqual(status, 200)
        code = data["code"]
        status, tracked = call(self.base, "POST", "/api/leads/track", {"code": code, "phone": "01012345678"})
        self.assertEqual((status, tracked["status"]), (200, "new"))
        status, _ = call(self.base, "POST", "/api/leads/track", {"code": code, "phone": "01099999999"})
        self.assertEqual(status, 404)

        staff = self.token("staff@noor.test")
        status, leads = call(self.base, "GET", "/api/leads?status=new", token=staff)
        lead = [l for l in leads if l["code"] == code][0]
        status, data = call(self.base, "POST", "/api/leads/%d/status" % lead["id"], {"status": "confirmed"}, staff)
        self.assertEqual((status, data["error"]), (409, "bad_transition"))
        status, data = call(self.base, "POST", "/api/leads/%d/assign" % lead["id"], {"barber_id": 1}, staff)
        self.assertEqual((status, data["status"]), (200, "assigned"))
        status, data = call(self.base, "POST", "/api/leads/%d/status" % lead["id"], {"status": "confirmed"}, staff)
        self.assertEqual((status, data["status"]), (200, "confirmed"))
        status, data = call(self.base, "POST", "/api/leads/%d/status" % lead["id"], {"status": "done"}, staff)
        self.assertEqual(data["status"], "done")
        kinds = [f["kind"] for f in data["follow_ups"]]
        self.assertIn("reminder_before", kinds)
        self.assertIn("follow_up_after", kinds)
        status, data = call(self.base, "POST", "/api/leads/%d/status" % lead["id"], {"status": "cancelled"}, staff)
        self.assertEqual((status, data["error"]), (409, "bad_transition"))

    def test_salon_isolation(self):
        sultan = self.token("owner@sultan.test")
        status, leads = call(self.base, "GET", "/api/leads", token=sultan)
        self.assertEqual((status, leads), (200, []))
        status, data = call(self.base, "GET", "/api/leads/1", token=sultan)
        self.assertEqual(status, 404)
        status, data = call(self.base, "POST", "/api/leads/1/assign", {"barber_id": 3}, sultan)
        self.assertEqual(status, 404)

    def test_roles_are_enforced(self):
        status, _ = call(self.base, "GET", "/api/leads")
        self.assertEqual(status, 401)
        owner = self.token("owner@noor.test")
        status, _ = call(self.base, "GET", "/api/admin/users", token=owner)
        self.assertEqual(status, 403)
        admin = self.token("admin@barberlink.test")
        status, users = call(self.base, "GET", "/api/admin/users", token=admin)
        self.assertEqual(status, 200)
        self.assertNotIn("password_hash", users[0])

    def test_slot_is_taken_after_capacity(self):
        slot = self.free_slot(salon_id=3, days=6)  # The Cut Room has one barber
        status, data = self.booking(salon_id=3, service_id=11, scheduled_at=slot)
        self.assertEqual(status, 200, data)
        status, data = self.booking(salon_id=3, service_id=11, scheduled_at=slot, phone="01112223344")
        self.assertEqual((status, data["error"]), (409, "slot_unavailable"))

    def test_admin_adds_user_and_area(self):
        admin = self.token("admin@barberlink.test")
        status, data = call(self.base, "POST", "/api/admin/users", {
            "role": "staff", "name": "New Staff", "email": "new@noor.test", "password": "short", "salon_id": 1}, admin)
        self.assertEqual((status, data["error"]), (400, "bad_password"))
        status, data = call(self.base, "POST", "/api/admin/users", {
            "role": "staff", "name": "New Staff", "email": "new@noor.test", "password": "a-long-password-1", "salon_id": 1}, admin)
        self.assertEqual(status, 200)
        status, data = call(self.base, "POST", "/api/admin/areas", {"slug": "test-area", "name_en": "Test", "name_ar": "اختبار"}, admin)
        self.assertEqual(status, 200)
        status, audit = call(self.base, "GET", "/api/admin/audit", token=admin)
        self.assertTrue(any(a["action"] == "user_added" for a in audit))

    def test_login_failure_and_rate_limit(self):
        status, data = call(self.base, "POST", "/api/auth/login", {"email": "owner@noor.test", "password": "wrong-password"})
        self.assertEqual((status, data["error"]), (401, "bad_credentials"))
        for _ in range(12):
            status, data = call(self.base, "POST", "/api/auth/login", {"email": "x@y.test", "password": "nope"})
        self.assertEqual(status, 429)

    def test_static_and_headers(self):
        with urllib.request.urlopen(self.base + "/") as r:
            self.assertEqual(r.status, 200)
            self.assertIn("default-src 'self'", r.headers["Content-Security-Policy"])
        try:
            urllib.request.urlopen(self.base + "/../server.py")
            self.fail("path traversal was served")
        except urllib.error.HTTPError as e:
            self.assertEqual(e.code, 404)


if __name__ == "__main__":
    unittest.main()
