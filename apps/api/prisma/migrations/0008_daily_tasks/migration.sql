-- A pond's daily schedule, and a supervisor's check of what was entered. The day's tasks follow from the
-- schedule and the entries, so a task is done by making the real entry and nothing is typed twice.

CREATE TABLE plans (
  id             uuid PRIMARY KEY,
  tenant_id      uuid NOT NULL REFERENCES tenants (id),
  pond_id        uuid NOT NULL,
  type           text NOT NULL CHECK (type IN ('feed', 'check_tray', 'water', 'mortality', 'sampling')),
  -- Meal number, or morning or evening; empty for once a day.
  slot           text NOT NULL,
  due_time       text NOT NULL CHECK (due_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  grace_minutes  integer NOT NULL CHECK (grace_minutes BETWEEN 0 AND 720),
  needs_check    boolean NOT NULL,
  active         boolean NOT NULL DEFAULT true,
  created_by     uuid NOT NULL REFERENCES users (id),
  FOREIGN KEY (tenant_id, pond_id) REFERENCES ponds (tenant_id, id)
);
CREATE UNIQUE INDEX plan_once ON plans (pond_id, type, slot) WHERE active;

ALTER TABLE records ADD COLUMN verified_by uuid REFERENCES users (id);
ALTER TABLE records ADD COLUMN verified_at timestamptz;
ALTER TABLE records DROP CONSTRAINT records_type_check;
ALTER TABLE records ADD CONSTRAINT records_type_check CHECK (type IN
  ('feed', 'check_tray', 'water', 'mortality', 'sampling', 'harvest', 'survival', 'receipt', 'issue', 'treatment', 'delay'));

ALTER TABLE change_log DROP CONSTRAINT change_log_entity_check;
ALTER TABLE change_log ADD CONSTRAINT change_log_entity_check CHECK (entity IN
  ('farm', 'pond', 'crop', 'record', 'money', 'product', 'dealer', 'settings', 'plan'));

-- Managers and supervisors set the schedule. The stored roles of existing companies gain the permission.
UPDATE roles SET permissions = array_append(permissions, 'task.manage')
 WHERE key IN ('manager', 'supervisor') AND NOT permissions @> ARRAY['task.manage'];

CREATE OR REPLACE FUNCTION seed_roles(company uuid) RETURNS void
  LANGUAGE sql
  AS $$
    INSERT INTO roles (tenant_id, key, name, permissions) VALUES
      (company, 'owner', 'Owner', '{}'),
      (company, 'manager', 'Manager',
        '{farm.view,farm.manage,crop.manage,entry.create,entry.correct,stock.manage,task.manage}'),
      (company, 'supervisor', 'Supervisor', '{farm.view,entry.create,entry.correct,stock.manage,task.manage}'),
      (company, 'worker', 'Pond worker', '{farm.view,entry.create}'),
      (company, 'technician', 'Technician', '{farm.view,entry.create}'),
      (company, 'storekeeper', 'Storekeeper', '{farm.view,stock.manage}'),
      (company, 'accountant', 'Accountant', '{farm.view,money.view,money.edit}')
    ON CONFLICT DO NOTHING
  $$;

ALTER TABLE plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE plans FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON plans USING (tenant_id = current_app_tenant()) WITH CHECK (tenant_id = current_app_tenant());
GRANT SELECT, INSERT, UPDATE ON plans TO aqua_app;
