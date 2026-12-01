-- Crops, daily entries, money records and the sync log.

ALTER TABLE farms ADD COLUMN place text;

ALTER TABLE ponds ADD COLUMN depth_m numeric(5, 2) CHECK (depth_m > 0);
ALTER TABLE ponds ADD COLUMN pond_type text CHECK (pond_type IN ('earthen', 'lined'));
ALTER TABLE ponds ADD COLUMN aerator_count integer CHECK (aerator_count >= 0);

ALTER TABLE crops ADD COLUMN species text NOT NULL DEFAULT 'vannamei'
  CHECK (species IN ('vannamei', 'black_tiger'));
ALTER TABLE crops ADD COLUMN stocking_date date;
ALTER TABLE crops ADD COLUMN pl_count integer CHECK (pl_count > 0);
ALTER TABLE crops ADD COLUMN hatchery text;
ALTER TABLE crops ADD COLUMN closed_at timestamptz;
ALTER TABLE crops ADD CONSTRAINT stocking_complete
  CHECK ((stocking_date IS NULL) = (pl_count IS NULL));

-- Daily facts and, separately, money facts (ADR-013). Rows are never edited except for status.
CREATE TABLE records (
  id             uuid PRIMARY KEY,
  tenant_id      uuid NOT NULL REFERENCES tenants (id),
  crop_id        uuid NOT NULL,
  type           text NOT NULL
                 CHECK (type IN ('feed', 'check_tray', 'water', 'mortality', 'sampling', 'harvest', 'survival')),
  local_date     date NOT NULL,
  natural_key    text,
  data           jsonb NOT NULL,
  occurred_at    timestamptz NOT NULL,
  received_at    timestamptz NOT NULL DEFAULT now(),
  created_by     uuid NOT NULL REFERENCES users (id),
  supersedes_id  uuid,
  status         text NOT NULL CHECK (status IN ('active', 'review', 'superseded', 'void')),
  review_reason  text,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, crop_id) REFERENCES crops (tenant_id, id),
  FOREIGN KEY (tenant_id, supersedes_id) REFERENCES records (tenant_id, id)
);
-- The same fact cannot be counted twice (G-14).
CREATE UNIQUE INDEX record_once ON records (crop_id, local_date, natural_key)
  WHERE status = 'active' AND natural_key IS NOT NULL;
CREATE INDEX records_by_crop ON records (tenant_id, crop_id, local_date);

CREATE TABLE money_records (
  id             uuid PRIMARY KEY,
  tenant_id      uuid NOT NULL REFERENCES tenants (id),
  crop_id        uuid NOT NULL,
  type           text NOT NULL CHECK (type IN ('expense', 'harvest_money', 'expected_price')),
  local_date     date NOT NULL,
  data           jsonb NOT NULL,
  occurred_at    timestamptz NOT NULL,
  received_at    timestamptz NOT NULL DEFAULT now(),
  created_by     uuid NOT NULL REFERENCES users (id),
  -- For harvest money: the harvest record it belongs to.
  record_id      uuid,
  supersedes_id  uuid,
  status         text NOT NULL CHECK (status IN ('active', 'review', 'superseded', 'void')),
  review_reason  text,
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, crop_id) REFERENCES crops (tenant_id, id),
  FOREIGN KEY (tenant_id, record_id) REFERENCES records (tenant_id, id),
  FOREIGN KEY (tenant_id, supersedes_id) REFERENCES money_records (tenant_id, id)
);
CREATE INDEX money_by_crop ON money_records (tenant_id, crop_id, local_date);

-- An operation id is applied once; a repeat gets the stored answer.
CREATE TABLE applied_ops (
  tenant_id   uuid NOT NULL REFERENCES tenants (id),
  op_id       uuid NOT NULL,
  result      jsonb NOT NULL,
  applied_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, op_id)
);

-- One counter row per tenant. Updating it locks the row until commit, so sequence order
-- equals commit order and a pull cursor can never skip a change (G-24).
CREATE TABLE tenant_counters (
  tenant_id  uuid PRIMARY KEY REFERENCES tenants (id),
  seq        bigint NOT NULL
);

CREATE TABLE change_log (
  tenant_id     uuid NOT NULL REFERENCES tenants (id),
  seq           bigint NOT NULL,
  entity        text NOT NULL CHECK (entity IN ('farm', 'pond', 'crop', 'record', 'money')),
  entity_id     uuid NOT NULL,
  PRIMARY KEY (tenant_id, seq)
);

-- Existing farms and ponds must appear in the first pull. Runs as the owner, before RLS is forced.
INSERT INTO change_log (tenant_id, seq, entity, entity_id)
SELECT tenant_id, row_number() OVER (PARTITION BY tenant_id ORDER BY rank, created_at, id), entity, id
FROM (
  SELECT tenant_id, id, created_at, 'farm' AS entity, 1 AS rank FROM farms
  UNION ALL
  SELECT tenant_id, id, created_at, 'pond', 2 FROM ponds
  UNION ALL
  SELECT tenant_id, id, created_at, 'crop', 3 FROM crops
) existing;
INSERT INTO tenant_counters (tenant_id, seq)
SELECT tenant_id, max(seq) FROM change_log GROUP BY tenant_id;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['records', 'money_records', 'applied_ops', 'tenant_counters', 'change_log'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I USING (tenant_id = current_app_tenant()) WITH CHECK (tenant_id = current_app_tenant())', t);
  END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE ON records, money_records, tenant_counters TO aqua_app;
GRANT SELECT, INSERT ON applied_ops, change_log TO aqua_app;
