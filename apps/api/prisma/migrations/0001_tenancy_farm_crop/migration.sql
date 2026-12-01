-- First slice: identity, farm hierarchy and crop. Species, stocking and entries follow in sprint 1-2.
-- Requires the aqua_app role (infra/postgres/init.sql).

CREATE TABLE users (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mobile      text NOT NULL UNIQUE,
  name        text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE tenants (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE memberships (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES tenants (id),
  user_id     uuid NOT NULL REFERENCES users (id),
  role_key    text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, user_id)
);

CREATE TABLE branches (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES tenants (id),
  name        text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  deleted_at  timestamptz,
  UNIQUE (tenant_id, id)
);

CREATE TABLE farms (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES tenants (id),
  branch_id   uuid,
  name        text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  deleted_at  timestamptz,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, branch_id) REFERENCES branches (tenant_id, id)
);

CREATE TABLE ponds (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES tenants (id),
  farm_id     uuid NOT NULL,
  name        text NOT NULL,
  area_m2     numeric(12, 2) NOT NULL CHECK (area_m2 > 0),
  created_at  timestamptz NOT NULL DEFAULT now(),
  deleted_at  timestamptz,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, farm_id) REFERENCES farms (tenant_id, id)
);

CREATE TABLE crops (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES tenants (id),
  pond_id     uuid NOT NULL,
  status      text NOT NULL DEFAULT 'preparation'
              CHECK (status IN ('preparation', 'stocked', 'harvested', 'closed')),
  start_date  date NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  deleted_at  timestamptz,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, pond_id) REFERENCES ponds (tenant_id, id)
);

CREATE UNIQUE INDEX one_active_crop ON crops (pond_id)
  WHERE status <> 'closed' AND deleted_at IS NULL;

CREATE INDEX farms_branch ON farms (tenant_id, branch_id);
CREATE INDEX ponds_farm ON ponds (tenant_id, farm_id);
CREATE INDEX crops_pond ON crops (tenant_id, pond_id);

-- Row-level security. With no tenant set, current_app_tenant() is NULL and no row is visible.
CREATE FUNCTION current_app_tenant() RETURNS uuid
  LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('app.tenant_id', true), '')::uuid $$;

ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenants FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON tenants
  USING (id = current_app_tenant()) WITH CHECK (id = current_app_tenant());

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['memberships', 'branches', 'farms', 'ponds', 'crops'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I USING (tenant_id = current_app_tenant()) WITH CHECK (tenant_id = current_app_tenant())', t);
  END LOOP;
END $$;

-- No DELETE: records are soft-deleted. users is a platform table; sign-up and login queries
-- (including "which tenants am I in") need their own narrow path, designed with identity (ADR-008).
GRANT USAGE ON SCHEMA public TO aqua_app;
GRANT SELECT, INSERT, UPDATE ON users, tenants, memberships, branches, farms, ponds, crops TO aqua_app;
