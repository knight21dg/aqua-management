-- Business types and packs of a company (blueprint section 3), pausing a company, and Knight21 staff.

-- Companies made before this were all shrimp farms; the column default gives them that, then goes away.
ALTER TABLE tenants ADD COLUMN business_types text[] NOT NULL DEFAULT '{shrimp_farm}';
ALTER TABLE tenants ALTER COLUMN business_types SET DEFAULT '{}';
ALTER TABLE tenants ADD COLUMN plan text NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'standard', 'pro', 'dealer'));
ALTER TABLE tenants ADD COLUMN suspended_at timestamptz;

-- A decision about one pack. Without a row, a pack is on when the company's work brings it.
CREATE TABLE company_packs (
  tenant_id  uuid NOT NULL REFERENCES tenants (id),
  pack       text NOT NULL,
  enabled    boolean NOT NULL,
  -- Set by Knight21 for the plan: the company cannot change it.
  locked     boolean NOT NULL DEFAULT false,
  PRIMARY KEY (tenant_id, pack)
);
ALTER TABLE company_packs ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_packs FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON company_packs
  USING (tenant_id = current_app_tenant()) WITH CHECK (tenant_id = current_app_tenant());
GRANT SELECT, INSERT, UPDATE ON company_packs TO aqua_app;

-- Knight21 staff. Added by hand by the schema owner: the application can only read the list.
CREATE TABLE platform_admins (
  user_id     uuid PRIMARY KEY REFERENCES users (id),
  created_at  timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON platform_admins TO aqua_app;

-- An admin may read the list of companies. Naming a user is not enough: the database checks the list.
-- Everything else about a company is still reached one company at a time, under its own isolation.
CREATE POLICY admin_reads_tenants ON tenants FOR SELECT
  USING (EXISTS (SELECT 1 FROM platform_admins a WHERE a.user_id = current_app_user()));
