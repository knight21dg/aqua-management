# Staff view: data model

## Table classes

| Class | `tenant_id` | Examples |
|---|---|---|
| Platform | none | users, species, feeding_rate_tables, survival_curves, regions, price_board, plans, resellers |
| Tenant | required, RLS forced | farms, crops, entries, ledger |
| Link | explicit grant between parties | memberships, dealer_links, reseller_tenants, support_grants |

Tenant overrides of masters are separate tenant tables.

## Common columns

`id` UUIDv7 (client-generated allowed) · `tenant_id` · `created_at` · `created_by` · `updated_at` · `deleted_at` · `version`.
Immutable fact tables add `occurred_at` · `local_date` · `received_at` · `device_id` · `source` (manual, voice, device, import) · `supersedes_id` · `status` (active, review, superseded, void).

Units: weight grams (integer), money paise (integer), area m² (numeric), measurements numeric with fixed scale. Never floating point for money or stock.

## Core relationships

```mermaid
erDiagram
  TENANT ||--o{ BRANCH : has
  BRANCH ||--o{ FARM : has
  FARM ||--o{ POND : has
  POND ||--o{ CROP : "one active"
  CROP ||--o{ CROP_SPECIES : stocks
  CROP ||--o{ FEED_ENTRY : records
  CROP ||--o{ WATER_READING : records
  CROP ||--o{ HARVEST : yields
  CROP ||--o{ COST_ENTRY : accumulates
  STORE ||--o{ STOCK_MOVEMENT : tracks
  PRODUCT ||--o{ STOCK_BATCH : has
  STOCK_BATCH ||--o{ STOCK_MOVEMENT : moves
  USER ||--o{ MEMBERSHIP : holds
  TENANT ||--o{ MEMBERSHIP : grants
  MEMBERSHIP ||--o{ MEMBER_SCOPE : limits
```

## As built

Daily entries are in `records` and money entries in `money_records` (ADR-015), not in the per-type tables listed below. Sync uses `change_log`, `tenant_counters` and `applied_ops`; held entries are rows with status `review`.

Parties (7 December 2026, migration 0010): `dealers` became `parties` with the same ids. A party has a kind (farmer, dealer, supplier, buyer, lab, technician, other), village, GSTIN, an opening balance (positive: we owe them; negative: they owe us; set only when added), a credit limit and `hidden_at`. A party with entries is hidden, never deleted.

Packs (4 December 2026, migration 0009): `tenants` has `business_types`, `plan` and `suspended_at`; `company_packs` holds a row only for a switch someone set, otherwise a pack follows the kinds of business; `platform_admins` lists Knight21 staff.

## Tables by module

The first migration in `apps/api/prisma` creates users, tenants, memberships, branches, farms, ponds and a minimal crops table.

| Module | Tables (new or changed vs DEV §9 marked *) | Release |
|---|---|---|
| identity | tenants, users, memberships*, roles, permissions, role_permissions*, member_scopes, devices_app* | R1 |
| org | branches, teams, team_members, invites*, handover_notes* | R1 / R2 |
| farm | farms, ponds, pond_equipment, maintenance_events* | R1 / R2 |
| crop | crops, crop_species*, stockings, pond_preparations, crop_transfers*, hatcheries* | R1 / R2 |
| entries | feed_entries, check_tray_entries, water_readings, mortality_entries, samplings, treatments, water_operations*, biosecurity_checks*, visitor_logs* | R1 / R3 |
| tasks | sop_templates, sop_steps, tasks | R2 |
| inventory | products, stores*, purchases, purchase_items, stock_batches, stock_movements* (replaces stock_issues), stock_counts* | R1 / R2 |
| finance | cost_entries*, cost_allocations, parties*, party_ledger*, purchase_financials*, harvest_financials*, expected_prices*, leases, lease_dues*, partners, partner_shares, labour, attendance, payroll | R1 / R2 |
| harvest | harvests, buyers, buyer_receipts, buyer_quotes | R1 / R3 |
| sync | change_log*, applied_ops*, review_items*, sync_cursors | R1 |
| alerting | alert_rules, alerts, notification_rules*, notification_deliveries* | R1 / R2 |
| files | documents, attachments* | R1 |
| platform | plans*, subscriptions, invoices, payments_saas*, usage_counters*, feature_flags*, support_grants*, audit_log | R1 / R2 |

`payments` in DEV is renamed to `buyer_receipts` so it is not confused with subscription payments.

## Constraints that must exist from migration one

```sql
CREATE UNIQUE INDEX one_active_crop ON crops (pond_id)
  WHERE status <> 'closed' AND deleted_at IS NULL;

CREATE UNIQUE INDEX feed_meal_once ON feed_entries (crop_id, local_date, meal_no)
  WHERE status = 'active';

ALTER TABLE crops ENABLE ROW LEVEL SECURITY;
ALTER TABLE crops FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON crops
  USING (tenant_id = current_setting('app.tenant_id')::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id')::uuid);
```

- Foreign keys between tenant tables include `tenant_id`, so a row cannot point across tenants.
- No device or AI tables while those features are deferred (ADR-014).
- Audit log is insert-only for the application role.
- Migrations are expand, then contract, so old app versions keep working.
