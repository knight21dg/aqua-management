# AquaFlow

Telugu-first, offline-capable shrimp and fish farm management. Working name.

Start with [docs/README.md](docs/README.md). What works today: [status](docs/03-senior/status.md). Designs there are **proposed**, not approved.

## Layout

| Path | What it is | State |
|---|---|---|
| `apps/api` | NestJS API, SQL migrations, tenant isolation | login, sign-up, crops, daily entries, stock, money, sync, tenant isolation |
| `apps/web` | Next.js dashboard | owner dashboard, read-only; dealer and admin not built |
| `packages/farm-ts` | crop figures, comparisons and ledger used by the web | tested against the phone on a shared fixture |
| `apps/mobile` | Flutter Android app | offline daily entry, crop figures, sync and demo farm in Telugu, English, Hindi |
| `packages/calc-spec` | golden test vectors for the formulas | in use |
| `packages/calc-ts`, `packages/calc-dart` | the two calculation libraries | implemented |
| `packages/api-contract` | OpenAPI document and generated clients | not started |
| `infra` | local PostgreSQL and Redis | local development only |

## Run

Needs Node 20.15+, Flutter stable and Docker.

```sh
npm install
npm run build
npm test            # unit tests, no database needed
npm run db:up
npm run db:migrate
npm run test:db     # tenant isolation against real PostgreSQL
```

```sh
cd packages/calc-dart
dart pub get
dart test
```

```sh
cd apps/mobile
flutter pub get
flutter analyze
flutter test
```

Local ports: PostgreSQL 5440, Redis 6390. Credentials in `infra/` and `.env.example` are for local development only.
