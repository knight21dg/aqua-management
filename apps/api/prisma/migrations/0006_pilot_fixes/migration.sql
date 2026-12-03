-- A refresh token remembers the one that replaced it, so a reply lost on a weak network
-- can be asked for again without ending the session.
ALTER TABLE refresh_tokens ADD COLUMN successor_hash text;

-- The stock cost of a crop as it stood when the crop closed: {"<record id>": [paise, short quantity]}.
-- Later bills do not change a closed crop's figures unless the owner asks.
ALTER TABLE crops ADD COLUMN frozen_stock jsonb;

-- "Has this farm bought this kind of product?" and "was this bill already entered?"
CREATE INDEX records_receipts ON records (tenant_id, farm_id, local_date)
  WHERE type = 'receipt' AND status = 'active';
