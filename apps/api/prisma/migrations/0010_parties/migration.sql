-- Parties: one list of everyone the company trades with. It replaces dealers; every dealer keeps its id.
ALTER TABLE dealers RENAME TO parties;

ALTER TABLE parties
  ADD COLUMN kind text NOT NULL DEFAULT 'dealer'
    CHECK (kind IN ('farmer', 'dealer', 'supplier', 'buyer', 'lab', 'technician', 'other')),
  ADD COLUMN village text,
  ADD COLUMN gstin text
    CHECK (gstin IS NULL OR gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
  -- Positive: the company owes the party. Negative: the party owes the company. Set when the party is added.
  ADD COLUMN opening_balance_paise bigint NOT NULL DEFAULT 0
    CHECK (opening_balance_paise BETWEEN -1000000000000 AND 1000000000000),
  ADD COLUMN credit_limit_paise bigint
    CHECK (credit_limit_paise IS NULL OR credit_limit_paise BETWEEN 0 AND 1000000000000),
  -- A party with entries is never deleted, only hidden.
  ADD COLUMN hidden_at timestamptz;

-- Every later party names its kind; only the dealers that already existed take the default.
ALTER TABLE parties ALTER COLUMN kind DROP DEFAULT;

-- Changes of parties are logged as 'party'; older rows keep 'dealer' and still resolve to the same ids.
ALTER TABLE change_log DROP CONSTRAINT change_log_entity_check;
ALTER TABLE change_log ADD CONSTRAINT change_log_entity_check CHECK (entity IN
  ('farm', 'pond', 'crop', 'record', 'money', 'product', 'dealer', 'settings', 'plan', 'party'));
