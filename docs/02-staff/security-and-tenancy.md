# Staff view: identity, access and security

## Authorisation order (one shared guard, server side)

1. Authenticated user and device not revoked.
2. Active membership in the tenant named by the **token**.
3. Subscription state allows the action (trial, active, grace, read-only, closed). A running crop stays writable.
4. Plan feature flag is on.
5. Role grants the permission.
6. Resource is inside the member's scope (company, branches, farms, ponds; team limit for leads).
7. Money fields require `money.view` / `money.edit`.
8. Row-level security as the final guard.

A user with several companies selects one; switching issues a new token.

As built (4 December 2026): after membership the guard refuses a paused company (`COMPANY_SUSPENDED`), then checks the permission, then the pack a route belongs to (`PACK_OFF`). Sync operations of a pack that is off are rejected as `pack_off`. Plans are recorded but switch nothing.

### Transport hardening, as built (7 December 2026)

Every API answer carries `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, a deny-all `Content-Security-Policy` and `Cache-Control: no-store`; `Strict-Transport-Security` is added in production and `X-Powered-By` is removed. One client address may make 300 requests a minute (`RATE_LIMIT_PER_MINUTE`); the next gets `TOO_MANY_REQUESTS` (429) with `Retry-After`. Health checks are not counted. The count is in memory, so it is per process and resets at a restart: a second API instance needs a shared store. Sign-in codes keep their own limits in the database. Not built: a lock-out after repeated wrong tokens, and limits per user.

### Knight21 admin, as built

A person is Knight21 staff only if their user id is in `platform_admins`. The application may read that table and cannot write it, so a row is added by hand with the schema owner's connection, after the person has signed in once:

```sql
INSERT INTO platform_admins (user_id) SELECT id FROM users WHERE mobile = '+91XXXXXXXXXX';
```

Admins see company names, kinds of business, plan, the number of people and packs. Row-level security lets them list companies; they read no farm or money records and are members of no company. Every change is written to that company's audit log. The consented, time-limited support grant below is not built.

## Permission catalogue (starter)

`farm.manage · crop.manage · entry.create · entry.correct · stock.purchase · stock.issue · task.manage · attendance.mark · money.view · money.edit · harvest.record · report.view · report.export · staff.manage · role.manage · billing.manage · audit.view`

| Role template | Notable limits |
|---|---|
| Owner | all within tenant |
| Partner | profit, expenses, own statement; no edits |
| Branch manager | own branch |
| Supervisor / team lead | no money unless granted; own team or farms |
| Pond worker | `entry.create` on assigned ponds; simple mode |
| Technician | water tests and prescriptions; no client money |
| Dealer | linked ledger only, through dealer link |
| Store keeper, accountant | proposed templates for alert routing (G-09) |
| Super admin | platform; tenant data only through consented, time-limited, logged support grant |
| Reseller | tenant list, plan and renewal data; no farm records unless separately a member |

## Sessions and offline

- OTP: rate limit per number, device and IP; short expiry; attempt cap.
- Access token 15 minutes; rotating refresh token bound to the device, with reuse detection. Exception for lost replies: for 60 seconds, while the replacement is unused, the old token gets a new replacement and the lost one is retired.
- Offline lease (proposed 14 days). After expiry, entry stays possible so no data is lost; money views lock until the app reconnects.
- Database key is random and held in Android Keystore. The PIN gates access with delay and lockout; it is not the key.
- Shared phones: one local profile per user, outbox tagged with the author.

## Threats to test

| Threat | Control |
|---|---|
| ID guessing across tenants | RLS, composite foreign keys, automated tenant A/B test on every route |
| Scope bypass through sync or reports | same guard for sync, exports and PDFs |
| Money leak to worker | separate tables, filtered pull, notification text checked for amounts |
| OTP abuse and SMS cost attack | rate limits, caps, alerting |
| Signed file URL sharing | short expiry, tenant check before signing |
| Excel import | size limits, formula-injection escaping on export, validate before write |
| Webhook forgery (payments, WhatsApp) | signature verification, idempotent handling |
| Insider / support access | consent, expiry, owner-visible log |

## Data lifecycle

Export to Excel for the owner (NFR-08). Deletion: disable access immediately, purge personal and farm data after a grace period, keep only what tax and legal duties require, anonymised where possible. Benchmark use only with recorded consent, aggregated over a minimum number of farms (proposed 5). **Legal review required.**
