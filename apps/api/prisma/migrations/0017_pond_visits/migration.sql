-- Pond visits: a person goes to a pond on a few days, usually because of an alert, and writes down what they
-- found and what they advise. The days follow from the start, the length and the interval; a row in visits is
-- a day that was done.

CREATE TABLE visit_plans (
  id           uuid PRIMARY KEY,
  tenant_id    uuid NOT NULL REFERENCES tenants (id),
  pond_id      uuid NOT NULL,
  alert_id     uuid,
  reason       text NOT NULL CHECK (length(reason) BETWEEN 1 AND 200),
  person_id    uuid NOT NULL REFERENCES users (id),
  start_date   date NOT NULL,
  days         integer NOT NULL CHECK (days BETWEEN 1 AND 60),
  every_days   integer NOT NULL CHECK (every_days BETWEEN 1 AND 7),
  status       text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'solved', 'cancelled')),
  created_by   uuid NOT NULL REFERENCES users (id),
  created_at   timestamptz NOT NULL DEFAULT now(),
  closed_by    uuid REFERENCES users (id),
  closed_on    date,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, pond_id) REFERENCES ponds (tenant_id, id),
  FOREIGN KEY (tenant_id, alert_id) REFERENCES alerts (tenant_id, id),
  CHECK ((status = 'open') = (closed_on IS NULL))
);
-- One open plan for one alert.
CREATE UNIQUE INDEX visit_plan_open_once ON visit_plans (alert_id) WHERE status = 'open';

CREATE TABLE visits (
  tenant_id    uuid NOT NULL REFERENCES tenants (id),
  plan_id      uuid NOT NULL,
  visit_date   date NOT NULL,
  found        text NOT NULL CHECK (length(found) BETWEEN 1 AND 1000),
  advice       text CHECK (length(advice) <= 1000),
  done_by      uuid NOT NULL REFERENCES users (id),
  done_at      timestamptz NOT NULL,
  PRIMARY KEY (plan_id, visit_date),
  FOREIGN KEY (tenant_id, plan_id) REFERENCES visit_plans (tenant_id, id)
);

ALTER TABLE change_log DROP CONSTRAINT change_log_entity_check;
ALTER TABLE change_log ADD CONSTRAINT change_log_entity_check CHECK (entity IN
  ('farm', 'pond', 'crop', 'record', 'money', 'product', 'dealer', 'settings', 'plan', 'party', 'alert', 'visit'));

ALTER TABLE visit_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE visit_plans FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON visit_plans USING (tenant_id = current_app_tenant()) WITH CHECK (tenant_id = current_app_tenant());
GRANT SELECT, INSERT, UPDATE ON visit_plans TO aqua_app;

ALTER TABLE visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE visits FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON visits USING (tenant_id = current_app_tenant()) WITH CHECK (tenant_id = current_app_tenant());
GRANT SELECT, INSERT, UPDATE ON visits TO aqua_app;

-- Planning visits and seeing everyone's is a right of its own. A worker needs none: they get the visits given to them.
UPDATE roles SET permissions = array_append(permissions, 'visit.manage')
 WHERE key IN ('manager', 'supervisor', 'technician') AND NOT permissions @> ARRAY['visit.manage'];

CREATE OR REPLACE FUNCTION seed_roles(company uuid) RETURNS void
  LANGUAGE sql
  AS $$
    INSERT INTO roles (tenant_id, key, name, permissions) VALUES
      (company, 'owner', 'Owner', '{}'),
      (company, 'manager', 'Manager',
        '{farm.view,farm.manage,crop.manage,entry.create,entry.correct,stock.manage,task.manage,lab.add,limits.manage,visit.manage}'),
      (company, 'supervisor', 'Supervisor', '{farm.view,entry.create,entry.correct,stock.manage,task.manage,lab.add,visit.manage}'),
      (company, 'worker', 'Pond worker', '{farm.view,entry.create}'),
      (company, 'technician', 'Technician', '{farm.view,entry.create,lab.add,limits.manage,visit.manage}'),
      (company, 'storekeeper', 'Storekeeper', '{farm.view,stock.manage}'),
      (company, 'accountant', 'Accountant', '{farm.view,money.view,money.edit}')
    ON CONFLICT DO NOTHING
  $$;
