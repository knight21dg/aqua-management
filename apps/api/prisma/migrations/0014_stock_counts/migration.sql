-- What was found in a farm's store when it was counted (INV-07). Like a receipt, it belongs to the farm.
ALTER TABLE records DROP CONSTRAINT records_type_check;
ALTER TABLE records ADD CONSTRAINT records_type_check CHECK (type IN
  ('feed', 'check_tray', 'water', 'mortality', 'sampling', 'harvest', 'survival', 'receipt', 'issue', 'treatment', 'delay', 'count'));
ALTER TABLE records DROP CONSTRAINT records_owner;
ALTER TABLE records ADD CONSTRAINT records_owner CHECK (
  CASE WHEN type IN ('receipt', 'count') THEN farm_id IS NOT NULL AND crop_id IS NULL
       ELSE crop_id IS NOT NULL AND farm_id IS NULL END);

-- At or below this, the product is low in a farm's store (INV-05). Thousandths of the unit; null: not set.
ALTER TABLE products ADD COLUMN min_quantity integer CHECK (min_quantity > 0);
