# Tech stack

For the basic software. **In repo** = installed and exercised by the scaffold. **Planned** = proposed, not yet added or tested.

## Mobile

| Concern | Choice | Version | State | Reason |
|---|---|---|---|---|
| Framework | Flutter, Dart; Android only | 3.44.8, 3.12.2 | In repo | one team skill, good low-end performance |
| Localisation | flutter_localizations, ARB files | SDK | In repo | Telugu, English, Hindi |
| Local database | sqlite3 package | 3.5 | In repo | ADR-015 |
| Encryption | SQLite3 Multiple Ciphers; random key in secure storage | bundled | In repo; speed on a low-end phone unmeasured | NFR-07 |
| State | Riverpod | 3.5 | In repo | ADR-007 |
| Navigation | go_router | pin in sprint 0 | Planned | deep links from notifications |
| HTTP | dio; hand-written client until OpenAPI exists | 5.11 | In repo | timeouts, testable adapter |
| Token storage | flutter_secure_storage | 11.2 | In repo, not yet run on a device | encrypted on the phone |
| Background sync | WorkManager through a Flutter plugin | spike | Planned | sync when the app is closed |
| Push | Firebase Cloud Messaging | – | Planned | standard on Android |

## Web (dashboard, dealer, admin)

| Concern | Choice | Version | State | Reason |
|---|---|---|---|---|
| Framework | Next.js, React, TypeScript | 15.5, 19.3, 5.7 | In repo | one app, routes separated by role |
| UI | plain CSS with theme variables; own tables and SVG charts | – | In repo (ADR-017) | few dependencies; one place for colour |
| Server data | Next.js route handlers over the sync feed; figures from `packages/farm-ts` | – | In repo (ADR-017) | same data and rules as the phone |

## Backend

| Concern | Choice | Version | State | Reason |
|---|---|---|---|---|
| Runtime | Node.js | 24 LTS in CI | In repo (`.nvmrc`) | Node 20 is past end of life |
| Framework | NestJS, REST, modular monolith | 11.2 | In repo | ADR-001 |
| Data access | Prisma with reviewed SQL migrations | 6.19 | In repo | ADR-006 |
| Validation | class-validator DTOs | 0.14 | In repo | developer document standard |
| API contract | OpenAPI from code | – | Planned | generates clients |
| Jobs | BullMQ | – | Planned | alerts, reports, retries |
| Auth | OTP, JWT access (jsonwebtoken), rotating refresh | 9.0 | In repo; no SMS provider | provisional, see ADR-008 |
| Logs | pino, structured, no personal data | – | Planned | |
| PDF | HTML rendered by headless Chromium in the worker | – | Planned | Telugu script needs proper text shaping; test early |
| Excel | exceljs | – | Planned | import and export |

## Data and infrastructure

| Concern | Choice | State | Note |
|---|---|---|---|
| Database | PostgreSQL 17, row-level security | In repo | plain PostgreSQL; no TimescaleDB without devices |
| Queue and cache | Redis 7 | In repo (local) | check licence terms, or use Valkey |
| Files | S3-compatible managed storage | Planned | provider open; signed URLs only |
| Proxy | nginx with TLS | Planned | |
| Hosting | Docker Compose on a VPS | Planned for production | local Compose is in repo |
| CI/CD | GitHub Actions | Workflow written, never run | deploy steps not written |
| Errors | Sentry or GlitchTip | Planned | ADR-011 |
| Uptime | external checker | Planned | |

## External services

| Service | Choice | Open |
|---|---|---|
| WhatsApp | Cloud API, or reuse Knight21 Flow | template approval has lead time |
| SMS OTP | reuse Knight21 Flow, else an Indian provider | sender and template registration |
| Payments | Razorpay with UPI | R2 |

## Not used now

Python AI service, speech and vision models, MQTT broker, TimescaleDB, voice-call provider, microservices, Kubernetes.

## Version policy

Lockfiles are committed. The scaffold sits behind the newest majors of NestJS, Next.js and Prisma, partly because the current development machine runs Node 20.15. In sprint 0: move to Node 24, then decide on upgrades while the code is still small.

`npm audit` currently reports advisories in packages pulled in by Prisma's tooling and by Next.js (`deepmerge-ts`, `effect`, `postcss`). The offered forced fix changes major or older versions, so it was **not** applied. Review during the sprint 0 upgrade.
