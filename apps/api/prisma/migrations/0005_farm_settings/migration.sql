-- Water limits and the daily entry reminder time, one row per farm (OPS-04, NTF-03).
-- A farm without a row uses the default limits built into the app.

CREATE TABLE farm_settings (
  tenant_id   uuid NOT NULL REFERENCES tenants (id),
  farm_id     uuid NOT NULL,
  data        jsonb NOT NULL,
  updated_by  uuid NOT NULL REFERENCES users (id),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, farm_id),
  FOREIGN KEY (tenant_id, farm_id) REFERENCES farms (tenant_id, id)
);

ALTER TABLE change_log DROP CONSTRAINT change_log_entity_check;
ALTER TABLE change_log ADD CONSTRAINT change_log_entity_check CHECK (entity IN
  ('farm', 'pond', 'crop', 'record', 'money', 'product', 'dealer', 'settings'));

ALTER TABLE farm_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE farm_settings FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON farm_settings
  USING (tenant_id = current_app_tenant()) WITH CHECK (tenant_id = current_app_tenant());

GRANT SELECT, INSERT, UPDATE ON farm_settings TO aqua_app;
