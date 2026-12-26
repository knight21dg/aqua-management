-- What is inside a product, as its label says, so that banned medicines can be recognised (G-36).
ALTER TABLE products ADD COLUMN ingredients text CHECK (length(ingredients) BETWEEN 1 AND 300);

-- A laboratory's report on a crop.
ALTER TABLE records DROP CONSTRAINT records_type_check;
ALTER TABLE records ADD CONSTRAINT records_type_check CHECK (type IN
  ('feed', 'check_tray', 'water', 'mortality', 'sampling', 'harvest', 'survival', 'receipt', 'issue', 'treatment', 'delay', 'count', 'lab'));
