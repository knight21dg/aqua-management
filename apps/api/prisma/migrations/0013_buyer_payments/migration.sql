-- Money received from a buyer (HRV sales). Like a dealer payment, it belongs to the company, not to a crop.
ALTER TABLE money_records DROP CONSTRAINT money_records_type_check;
ALTER TABLE money_records ADD CONSTRAINT money_records_type_check CHECK (type IN
  ('expense', 'harvest_money', 'expected_price', 'purchase', 'dealer_payment', 'buyer_payment'));
ALTER TABLE money_records DROP CONSTRAINT money_records_owner;
ALTER TABLE money_records ADD CONSTRAINT money_records_owner CHECK (
  (crop_id IS NULL) = (type IN ('purchase', 'dealer_payment', 'buyer_payment')));
