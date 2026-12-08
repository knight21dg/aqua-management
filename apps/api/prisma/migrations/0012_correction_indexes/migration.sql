-- Finding what replaced an entry, and the price of a harvest or receipt, without reading the whole history.
CREATE INDEX records_supersedes ON records (tenant_id, supersedes_id) WHERE supersedes_id IS NOT NULL;
CREATE INDEX money_supersedes ON money_records (tenant_id, supersedes_id) WHERE supersedes_id IS NOT NULL;
CREATE INDEX money_by_record ON money_records (tenant_id, record_id) WHERE record_id IS NOT NULL;
