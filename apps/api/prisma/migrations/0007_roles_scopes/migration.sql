-- Roles as data, where each member may work, invitations and the audit log.

ALTER TABLE memberships ADD CONSTRAINT memberships_tenant_id UNIQUE (tenant_id, id);

-- A role is a named set of permissions. The owner always has every permission, whatever is stored.
CREATE TABLE roles (
  tenant_id    uuid NOT NULL REFERENCES tenants (id),
  key          text NOT NULL,
  name         text NOT NULL,
  permissions  text[] NOT NULL,
  PRIMARY KEY (tenant_id, key)
);

-- The starter roles of a company. Partner and dealer roles wait until their restricted views exist.
CREATE FUNCTION seed_roles(company uuid) RETURNS void
  LANGUAGE sql
  AS $$
    INSERT INTO roles (tenant_id, key, name, permissions) VALUES
      (company, 'owner', 'Owner', '{}'),
      (company, 'manager', 'Manager',
        '{farm.view,farm.manage,crop.manage,entry.create,entry.correct,stock.manage}'),
      (company, 'supervisor', 'Supervisor', '{farm.view,entry.create,entry.correct,stock.manage}'),
      (company, 'worker', 'Pond worker', '{farm.view,entry.create}'),
      (company, 'technician', 'Technician', '{farm.view,entry.create}'),
      (company, 'storekeeper', 'Storekeeper', '{farm.view,stock.manage}'),
      (company, 'accountant', 'Accountant', '{farm.view,money.view,money.edit}')
    ON CONFLICT DO NOTHING
  $$;

-- Where a member may work: the whole company, farms, or single ponds. No row means nowhere.
CREATE TABLE member_scopes (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL REFERENCES tenants (id),
  membership_id  uuid NOT NULL,
  kind           text NOT NULL CHECK (kind IN ('company', 'farm', 'pond')),
  target_id      uuid,
  CHECK ((kind = 'company') = (target_id IS NULL)),
  FOREIGN KEY (tenant_id, membership_id) REFERENCES memberships (tenant_id, id)
);
CREATE INDEX member_scopes_by_member ON member_scopes (tenant_id, membership_id);

CREATE TABLE invites (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES tenants (id),
  mobile       text NOT NULL,
  role_key     text NOT NULL,
  scopes       jsonb NOT NULL,
  invited_by   uuid NOT NULL REFERENCES users (id),
  created_at   timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL,
  accepted_at  timestamptz,
  cancelled_at timestamptz,
  FOREIGN KEY (tenant_id, role_key) REFERENCES roles (tenant_id, key)
);
CREATE INDEX invites_by_mobile ON invites (mobile);

-- Who changed money, removed something or changed permissions (ORG-11). Never updated.
CREATE TABLE audit_log (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id  uuid NOT NULL REFERENCES tenants (id),
  user_id    uuid NOT NULL REFERENCES users (id),
  action     text NOT NULL,
  detail     jsonb NOT NULL,
  at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_by_tenant ON audit_log (tenant_id, id DESC);

-- Existing companies get the roles, and their owners the whole company. Runs before RLS is forced.
SELECT seed_roles(id) FROM tenants;
INSERT INTO member_scopes (tenant_id, membership_id, kind)
SELECT tenant_id, id, 'company' FROM memberships;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['roles', 'member_scopes', 'invites', 'audit_log'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I USING (tenant_id = current_app_tenant()) WITH CHECK (tenant_id = current_app_tenant())', t);
  END LOOP;
END $$;

-- A signed-in person may read the open invitations to their own number, and those companies' names.
CREATE POLICY own_invites ON invites FOR SELECT
  USING (mobile = (SELECT u.mobile FROM users u WHERE u.id = current_app_user())
         AND accepted_at IS NULL AND cancelled_at IS NULL AND expires_at > now());
CREATE POLICY invited_tenants ON tenants FOR SELECT
  USING (id IN (SELECT i.tenant_id FROM invites i
                 WHERE i.mobile = (SELECT u.mobile FROM users u WHERE u.id = current_app_user())
                   AND i.accepted_at IS NULL AND i.cancelled_at IS NULL AND i.expires_at > now()));

GRANT SELECT, INSERT, UPDATE ON roles, invites TO aqua_app;
-- A member's scopes are replaced as a whole.
GRANT SELECT, INSERT, DELETE ON member_scopes TO aqua_app;
GRANT SELECT, INSERT ON audit_log TO aqua_app;
