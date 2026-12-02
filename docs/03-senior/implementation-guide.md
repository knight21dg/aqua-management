# Senior view: implementation guide

## Repository layout

The scaffold created the top-level apps, packages, `infra/` and CI. Folders under `modules` and `core`, and `worker.ts`, appear as they are built.

```text
aqua/
  apps/
    mobile/                 # Flutter
      lib/core/             # db, sync, auth, i18n, theme
      lib/features/<name>/  # data / domain / ui
    web/                    # Next.js: owner, dealer, admin
    api/                    # NestJS
      src/modules/<name>/   # controller, service, repo, dto, events, tests
      src/shared/           # guards, tenancy, errors, idempotency, audit
      src/worker.ts
      prisma/               # schema and SQL migrations
  packages/
    calc-spec/              # golden-vectors.json, formula notes
    calc-ts/
    farm-ts/                # crop figures, comparisons, ledger for the web
    calc-dart/
    api-contract/           # openapi.json, generated clients
  infra/                    # local compose now; nginx, backup, restore later
  docs/
```

## Backend module rules

- Controller validates and maps; service holds rules; repository holds queries.
- Every query runs inside the tenant transaction helper. A raw client outside it fails lint.
- Every route declares permission and scope resolver; a route without them fails startup.
- Writes from both REST and sync call the **same** service method.
- Cross-module use goes through exported services or events written to an outbox table in the same transaction.

## API conventions

- `/api/v1`; JSON; ISO 8601 times with offset; integer paise and grams.
- Errors: `{ "code": "CROP_CLOSED", "message": {"te": "...", "en": "..."}, "fields": [] }`.
- Cursor pagination; `Idempotency-Key` on app POSTs; rate limits per tenant and per phone.
- OpenAPI generated from code; the Flutter client generated from it; contract diff in CI blocks breaking changes.

### Endpoints missing from DEV §10 (add per sprint)

`/me`, `/tenants/switch` · `/branches`, `/teams`, `/members`, `/invites`, `/roles` · `/stocking`, `/entries/:id/revise`, `/reviews` · `/expected-prices` · `/tasks`, `/sop-templates` · `/stock/transfers`, `/stock/counts` · `/leases`, `/labour`, `/attendance` · `/notification-rules` · `/imports` · `/exports` · `/billing`, `/admin/*` · `/audit`

## App rules

- Screens read from local streams only; the network layer never feeds the UI directly.
- Save = one local transaction (fact + outbox).
- All text from localisation files, Telugu first; test longest Telugu strings at large font scale.
- Touch targets ≥ 48 dp; steppers and number pad; last value pre-filled **but visibly marked**, so it is not saved by accident.
- Sync chip on every screen; review items have a clear next action.
- Budgets checked in CI: APK size per ABI < 40 MB; home screen < 2 s with a 50-pond, 120-day fixture on a real 2 GB Android 9 phone.

## Testing

| Layer | What | Gate |
|---|---|---|
| Unit | every formula, golden vectors, posting rules | all pass in both languages |
| Integration | real PostgreSQL, RLS on | each module |
| Security | tenant A/B and scope matrix over all routes | any leak fails |
| Sync | cases in the sync document, randomised | nightly and pre-release |
| Contract | OpenAPI diff, old client against new server | pre-merge |
| End to end | sign-up → ponds → stocking → week of entries → harvest → P&L | pre-release |
| Performance | device budgets; load test at 20,000 ponds | pre-release |
| Field | 5 farmers complete a day unaided after 10-minute demo; native Telugu review | release |

## Definition of done

Requirement ID in the PR · offline behaviour covered · permission and scope tests · Telugu and English strings · audit entry where money, deletion or permission changes · migration is backward compatible · metrics and logs without personal data · docs and OpenAPI updated.

## Engineering standards

Trunk-based, short branches, one review minimum, two for sync, money, auth and migrations. Strict TypeScript and Dart analysis. Secrets never in the repository. Feature flags for unfinished work.
