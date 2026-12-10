-- Food Planks Data Portal — full Neon/Postgres schema.
-- Spec §6. Use drizzle/0000_*.sql for normal migrations; this file is a reference
-- for one-shot manual setup. Run scripts/seed-admin.ts afterwards.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username      TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,              -- argon2id
  display_name  TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('staff','admin')),
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  is_system     BOOLEAN NOT NULL DEFAULT FALSE,  -- QR guest account
  last_login_at TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE customers (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_hash      TEXT UNIQUE NOT NULL,     -- HMAC-SHA256(e164, PEPPER) -> lookup key
  phone_enc       TEXT NOT NULL,            -- AES-256-GCM(e164) -> admin reveal/export
  phone_masked    TEXT NOT NULL,            -- '99759853xx'
  phone_last4     TEXT NOT NULL DEFAULT '', -- additive: last-4 admin search (§8.4)
  first_name      TEXT,
  date_of_birth   DATE,
  source          TEXT NOT NULL CHECK (source IN ('legacy_import','portal')),
  baseline_visits INT  NOT NULL DEFAULT 0,  -- 1 for legacy
  consent_status  TEXT NOT NULL DEFAULT 'notice_given'
                  CHECK (consent_status IN ('legacy_unverified','notice_given','opted_out')),
  consent_at      TIMESTAMPTZ,
  first_seen_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_visit_at   TIMESTAMPTZ,
  deleted_at      TIMESTAMPTZ
);

CREATE TABLE birthday_reminders (
  id           BIGSERIAL PRIMARY KEY,
  customer_id  UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  reminder_date DATE NOT NULL,              -- upcoming birthday (YYYY-MM-DD)
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  notified_at  TIMESTAMPTZ,                 -- set once an admin has handled it
  UNIQUE (customer_id, reminder_date)
);
CREATE INDEX idx_birthday_reminders_due ON birthday_reminders(reminder_date, notified_at);

CREATE TABLE visits (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id   UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  visited_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  captured_by   UUID NOT NULL REFERENCES users(id),
  channel       TEXT NOT NULL DEFAULT 'staff' CHECK (channel IN ('staff','qr')),
  table_no      TEXT,
  party_size    INT CHECK (party_size BETWEEN 1 AND 50)
);
CREATE INDEX idx_visits_customer ON visits(customer_id, visited_at DESC);
CREATE INDEX idx_visits_date     ON visits(visited_at);
CREATE INDEX idx_visits_staff    ON visits(captured_by, visited_at);

CREATE TABLE entry_attempts (
  id          BIGSERIAL PRIMARY KEY,
  user_id     UUID REFERENCES users(id),
  phone_hash  TEXT,
  outcome     TEXT NOT NULL CHECK (outcome IN ('new_customer','new_visit','duplicate_in_window','invalid','rate_limited')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_entry_attempts_user ON entry_attempts(user_id, created_at);

CREATE TABLE daily_stats (
  stat_date   DATE PRIMARY KEY,
  total_bills INT,
  total_covers INT,
  updated_by  UUID REFERENCES users(id)
);

CREATE TABLE audit_log (
  id         BIGSERIAL PRIMARY KEY,
  user_id    UUID REFERENCES users(id),
  action     TEXT NOT NULL,
  target_id  TEXT,
  meta       JSONB,
  ip         INET,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_audit_created ON audit_log(created_at DESC);

CREATE TABLE settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
INSERT INTO settings VALUES
  ('visit_window_hours','6'),
  ('consent_text','Can we save your mobile number? We use it to recognise returning guests, improve our service and occasionally send offers. You can ask us to delete it anytime.'),
  ('import_locked','0'),
  ('staff_self_count','0'),
  ('qr_enabled','1'),
  ('retention_months','24'),
  ('qr_token','');

-- Additional tables for rate limiting + login lockout (§11).
CREATE TABLE rate_limit (
  key TEXT PRIMARY KEY,
  count INT NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE login_attempts (
  id BIGSERIAL PRIMARY KEY,
  username TEXT NOT NULL,
  ip INET,
  success BOOLEAN NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_login_attempts_user ON login_attempts(username, created_at);
