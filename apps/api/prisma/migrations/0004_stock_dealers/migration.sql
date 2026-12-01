-- Products, dealers, stock receipts and use, and the dealer ledger.
-- Stock quantities are whole thousandths of the product's unit (grams, millilitres).
-- Stock cost is not stored: it follows from receipts and use by first in, first out.

CREATE TABLE products (
  id          uuid PRIMARY KEY,
  tenant_id   uuid NOT NULL REFERENCES tenants (id),
  name        text NOT NULL,
  type        text NOT NULL
              CHECK (type IN ('feed', 'medicine', 'mineral', 'probiotic', 'chemical', 'diesel', 'other')),
  unit        text NOT NULL CHECK (unit IN ('kg', 'litre', 'piece')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id)
);

CREATE TABLE dealers (
  id          uuid PRIMARY KEY,
  tenant_id   uuid NOT NULL REFERENCES tenants (id),
  name        text NOT NULL,
  mobile      text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id)
);

-- A stock receipt belongs to a farm (its store), not to a crop.
ALTER TABLE records ALTER COLUMN crop_id DROP NOT NULL;
ALTER TABLE records ADD COLUMN farm_id uuid;
ALTER TABLE records ADD FOREIGN KEY (tenant_id, farm_id) REFERENCES farms (tenant_id, id);
ALTER TABLE records DROP CONSTRAINT records_type_check;
ALTER TABLE records ADD CONSTRAINT records_type_check CHECK (type IN
  ('feed', 'check_tray', 'water', 'mortality', 'sampling', 'harvest', 'survival', 'receipt', 'issue', 'treatment'));
ALTER TABLE records ADD CONSTRAINT records_owner CHECK (
  CASE WHEN type = 'receipt' THEN farm_id IS NOT NULL AND crop_id IS NULL
       ELSE crop_id IS NOT NULL AND farm_id IS NULL END);

-- Purchases and dealer payments belong to no crop.
ALTER TABLE money_records ALTER COLUMN crop_id DROP NOT NULL;
ALTER TABLE money_records DROP CONSTRAINT money_records_type_check;
ALTER TABLE money_records ADD CONSTRAINT money_records_type_check CHECK (type IN
  ('expense', 'harvest_money', 'expected_price', 'purchase', 'dealer_payment'));
ALTER TABLE money_records ADD CONSTRAINT money_records_owner CHECK (
  (crop_id IS NULL) = (type IN ('purchase', 'dealer_payment')));

ALTER TABLE change_log DROP CONSTRAINT change_log_entity_check;
ALTER TABLE change_log ADD CONSTRAINT change_log_entity_check CHECK (entity IN
  ('farm', 'pond', 'crop', 'record', 'money', 'product', 'dealer'));

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['products', 'dealers'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I USING (tenant_id = current_app_tenant()) WITH CHECK (tenant_id = current_app_tenant())', t);
  END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE ON products, dealers TO aqua_app;
