-- Water alerts the server keeps (OPS-04, NTF-01): raised from the readings, acknowledged by a person,
-- cleared by a newer reading within range. Messages wait in a queue until a provider sends them.

CREATE TABLE alerts (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES tenants (id),
  pond_id      uuid NOT NULL,
  crop_id      uuid NOT NULL,
  parameter    text NOT NULL,
  breach       text NOT NULL CHECK (breach IN ('low', 'high', 'swing')),
  severity     text NOT NULL CHECK (severity IN ('warning', 'critical')),
  value        double precision NOT NULL,
  limit_value  double precision NOT NULL,
  local_date   date NOT NULL,
  raised_at    timestamptz NOT NULL DEFAULT now(),
  cleared_at   timestamptz,
  acked_by     uuid REFERENCES users (id),
  acked_at     timestamptz,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, pond_id) REFERENCES ponds (tenant_id, id),
  FOREIGN KEY (tenant_id, crop_id) REFERENCES crops (tenant_id, id)
);
-- One open alert for one problem.
CREATE UNIQUE INDEX alert_open_once ON alerts (crop_id, parameter, breach) WHERE cleared_at IS NULL;

CREATE TABLE notifications (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES tenants (id),
  alert_id    uuid NOT NULL,
  user_id     uuid NOT NULL REFERENCES users (id),
  channel     text NOT NULL CHECK (channel IN ('whatsapp')),
  message     text NOT NULL,
  status      text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed')),
  attempts    integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now(),
  sent_at     timestamptz,
  FOREIGN KEY (tenant_id, alert_id) REFERENCES alerts (tenant_id, id)
);
CREATE INDEX notification_waiting ON notifications (tenant_id, created_at) WHERE status = 'pending';

ALTER TABLE change_log DROP CONSTRAINT change_log_entity_check;
ALTER TABLE change_log ADD CONSTRAINT change_log_entity_check CHECK (entity IN
  ('farm', 'pond', 'crop', 'record', 'money', 'product', 'dealer', 'settings', 'plan', 'party', 'alert'));

ALTER TABLE alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE alerts FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON alerts USING (tenant_id = current_app_tenant()) WITH CHECK (tenant_id = current_app_tenant());
GRANT SELECT, INSERT, UPDATE ON alerts TO aqua_app;

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON notifications USING (tenant_id = current_app_tenant()) WITH CHECK (tenant_id = current_app_tenant());
GRANT SELECT, INSERT, UPDATE ON notifications TO aqua_app;
