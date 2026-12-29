-- Two narrow rights: adding lab reports, and setting a farm's water limits. A technician gets both without the
-- right to change what others entered or how the farm is set up. Whoever could already do either keeps it.
UPDATE roles SET permissions = array_append(permissions, 'lab.add')
 WHERE key IN ('manager', 'supervisor', 'technician') AND NOT permissions @> ARRAY['lab.add'];
UPDATE roles SET permissions = array_append(permissions, 'limits.manage')
 WHERE key IN ('manager', 'technician') AND NOT permissions @> ARRAY['limits.manage'];

CREATE OR REPLACE FUNCTION seed_roles(company uuid) RETURNS void
  LANGUAGE sql
  AS $$
    INSERT INTO roles (tenant_id, key, name, permissions) VALUES
      (company, 'owner', 'Owner', '{}'),
      (company, 'manager', 'Manager',
        '{farm.view,farm.manage,crop.manage,entry.create,entry.correct,stock.manage,task.manage,lab.add,limits.manage}'),
      (company, 'supervisor', 'Supervisor', '{farm.view,entry.create,entry.correct,stock.manage,task.manage,lab.add}'),
      (company, 'worker', 'Pond worker', '{farm.view,entry.create}'),
      (company, 'technician', 'Technician', '{farm.view,entry.create,lab.add,limits.manage}'),
      (company, 'storekeeper', 'Storekeeper', '{farm.view,stock.manage}'),
      (company, 'accountant', 'Accountant', '{farm.view,money.view,money.edit}')
    ON CONFLICT DO NOTHING
  $$;
