-- Login (OTP, sessions) and company sign-up.

ALTER TABLE users ADD COLUMN language text NOT NULL DEFAULT 'te' CHECK (language IN ('te', 'en', 'hi'));

ALTER TABLE tenants ADD COLUMN created_by uuid REFERENCES users (id);
ALTER TABLE tenants ADD COLUMN signup_key uuid;
-- A repeated sign-up request cannot create a second company.
CREATE UNIQUE INDEX tenants_signup_once ON tenants (created_by, signup_key);

ALTER TABLE memberships ADD COLUMN revoked_at timestamptz;
CREATE INDEX memberships_user ON memberships (user_id);

ALTER TABLE farms ADD COLUMN default_species text
  CHECK (default_species IN ('vannamei', 'black_tiger'));

-- Platform tables: they exist before any tenant is chosen. Only hashes of codes and tokens are stored.
CREATE TABLE otp_challenges (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mobile       text NOT NULL,
  code_hash    text NOT NULL,
  ip           text NOT NULL,
  attempts     integer NOT NULL DEFAULT 0,
  created_at   timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL,
  consumed_at  timestamptz
);
CREATE INDEX otp_by_mobile ON otp_challenges (mobile, created_at DESC);
CREATE INDEX otp_by_ip ON otp_challenges (ip, created_at DESC);

CREATE TABLE sessions (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES users (id),
  device_id    text NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL,
  revoked_at   timestamptz
);
CREATE INDEX sessions_user ON sessions (user_id);

CREATE TABLE refresh_tokens (
  token_hash   text PRIMARY KEY,
  session_id   uuid NOT NULL REFERENCES sessions (id),
  created_at   timestamptz NOT NULL DEFAULT now(),
  used_at      timestamptz
);

-- "Which companies am I in?" is asked before a tenant is chosen. These policies allow READ ONLY,
-- and only for the signed-in user's own memberships. Never set both settings in one transaction.
CREATE FUNCTION current_app_user() RETURNS uuid
  LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;

CREATE POLICY own_memberships ON memberships FOR SELECT
  USING (user_id = current_app_user() AND revoked_at IS NULL);

CREATE POLICY member_tenants ON tenants FOR SELECT
  USING (id IN (SELECT m.tenant_id FROM memberships m
                 WHERE m.user_id = current_app_user() AND m.revoked_at IS NULL));

GRANT SELECT, INSERT, UPDATE ON otp_challenges, sessions, refresh_tokens TO aqua_app;
