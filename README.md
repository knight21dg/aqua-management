# AquaFlow

<img src="docs/brand/aquaflow-logo.png" width="420" alt="AquaFlow, aquaculture farm management">

Offline-capable shrimp and fish farm management, in English with Telugu as an option. Working name.

Start with [docs/README.md](docs/README.md). What works today: [status](docs/03-senior/status.md). Designs there are **proposed**, not approved.

## Layout

| Path | What it is | State |
|---|---|---|
| `apps/api` | NestJS API, SQL migrations, tenant isolation | login, sign-up, crops, daily entries, stock, money, sync, tenant isolation |
| `apps/web` | Next.js dashboard | role-based dashboard with daily work, store, money and team; dealer and admin not built |
| `packages/farm-ts` | crop figures, comparisons and ledger used by the web | tested against the phone on a shared fixture |
| `apps/mcp` | read-only MCP server and Claude API example over the sample farm | experiment; see the AI and MCP guide |
| `apps/mobile` | Flutter Android app | offline daily entry, crop figures, sync and demo farm in English, Telugu, Hindi |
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
