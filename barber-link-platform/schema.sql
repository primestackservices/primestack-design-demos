-- BARBER LINK Phase 1 schema.
-- Written in plain SQL so a move to PostgreSQL needs only small edits:
-- replace INTEGER PRIMARY KEY AUTOINCREMENT with GENERATED ALWAYS AS IDENTITY,
-- and TEXT timestamps with TIMESTAMPTZ.
-- Money is stored as whole EGP in INTEGER columns. Times are local Egypt time, "YYYY-MM-DDTHH:MM".

CREATE TABLE IF NOT EXISTS areas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS salons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  area_id INTEGER NOT NULL REFERENCES areas(id),
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  address_en TEXT NOT NULL DEFAULT '',
  address_ar TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  open_time TEXT NOT NULL DEFAULT '11:00',
  close_time TEXT NOT NULL DEFAULT '21:00',
  rating_x10 INTEGER NOT NULL DEFAULT 0,
  review_count INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  role TEXT NOT NULL CHECK (role IN ('customer','staff','owner','provider','admin')),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  salon_id INTEGER REFERENCES salons(id),
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS barbers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  salon_id INTEGER NOT NULL REFERENCES salons(id),
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  salon_id INTEGER NOT NULL REFERENCES salons(id),
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  price_egp INTEGER NOT NULL CHECK (price_egp >= 0),
  minutes INTEGER NOT NULL CHECK (minutes > 0),
  active INTEGER NOT NULL DEFAULT 1
);

-- A booking request is a lead.
CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  salon_id INTEGER NOT NULL REFERENCES salons(id),
  service_id INTEGER NOT NULL REFERENCES services(id),
  customer_id INTEGER REFERENCES users(id),
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  scheduled_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new'
    CHECK (status IN ('new','assigned','confirmed','done','cancelled','no_show')),
  assigned_barber_id INTEGER REFERENCES barbers(id),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash_at_salon','mobile_wallet','card')),
  price_egp INTEGER NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_leads_salon_status ON leads(salon_id, status);
CREATE INDEX IF NOT EXISTS idx_leads_slot ON leads(salon_id, scheduled_at);

CREATE TABLE IF NOT EXISTS lead_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id INTEGER NOT NULL REFERENCES leads(id),
  actor_user_id INTEGER REFERENCES users(id),
  type TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_lead ON lead_events(lead_id);

CREATE TABLE IF NOT EXISTS follow_ups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id INTEGER NOT NULL REFERENCES leads(id),
  kind TEXT NOT NULL CHECK (kind IN ('reminder_before','follow_up_after','custom')),
  due_at TEXT NOT NULL,
  done_at TEXT,
  note TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_followups_due ON follow_ups(done_at, due_at);

-- Egypt Personal Data Protection Law: record what each person agreed to, and when.
CREATE TABLE IF NOT EXISTS consents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id INTEGER REFERENCES leads(id),
  phone TEXT NOT NULL,
  purpose TEXT NOT NULL,
  text_version TEXT NOT NULL,
  granted_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_user_id INTEGER REFERENCES users(id),
  action TEXT NOT NULL,
  entity TEXT NOT NULL DEFAULT '',
  entity_id INTEGER,
  detail TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

-- Messages waiting to leave through the notification adapter (SMS or WhatsApp later).
CREATE TABLE IF NOT EXISTS outbox (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  channel TEXT NOT NULL,
  recipient TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  sent_at TEXT
);

-- Later modules. Tables exist so the design does not change. Phase 1 has no screens or API for them.
CREATE TABLE IF NOT EXISTS providers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  area_id INTEGER NOT NULL REFERENCES areas(id),
  bio TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS on_demand_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER REFERENCES users(id),
  area_id INTEGER NOT NULL REFERENCES areas(id),
  provider_id INTEGER REFERENCES providers(id),
  service_type TEXT NOT NULL,
  address TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'requested',
  price_egp INTEGER,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS job_posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  salon_id INTEGER NOT NULL REFERENCES salons(id),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS professional_services (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  provider_id INTEGER NOT NULL REFERENCES providers(id),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_egp INTEGER,
  active INTEGER NOT NULL DEFAULT 0
);
