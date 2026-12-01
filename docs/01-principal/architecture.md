# Architecture: basic software

Status: **Proposed**. Scope: the core farm product. **AI features and IoT are deferred** (ADR-014). Technology choices are in [tech stack](tech-stack.md).

## 1. What we are building

A Telugu-first, offline-capable system of record for shrimp and fish farms: ponds, crops, daily entries, stock, money, harvest, profit, teams and SaaS administration. A worker records a pond's day in under 60 seconds; an owner sees cost per kg and expected profit per pond.

**The product is a trustworthy ledger.** Records and money must be right before anything else is added.

## 2. Scope

| In | Deferred | Out (per PRD) |
|---|---|---|
| Android app, web dashboard, admin panel | AI-01 to AI-09: voice entry, assistant, photo screening, feed advice, predictions, usage metering | Marketplace |
| Ponds, crops, entries, tasks | IOT-01 to IOT-10: sensors, aerator control, feeders, device registry | Loans, insurance |
| Stock, expenses, dealer credit, lease, partners, labour, profit | AI reading of bill photos (part of INV-09; photo attachment stays) | Own hardware |
| Harvest, price board, harvest simulator (formula based), reports | | iOS (after pilot) |
| Branches, teams, roles, plans, billing | | |

103 of the 122 functional requirements remain. AI-08 (everything works by manual entry) is met by design. The IoT add-on plan is not offered. Check-tray feed suggestion (OPS-02) stays: it is a configured percentage rule.

## 3. Architecture drivers

| Rank | Quality | Measure | Consequence |
|---|---|---|---|
| 1 | Data integrity | No lost or duplicated records; profit matches hand calculation | Immutable facts, idempotent sync, one cost ledger |
| 2 | Offline operation | Every entry screen works with no network | The app reads and writes its local database |
| 3 | Isolation | Tenant A cannot reach tenant B on any endpoint | Server scope guard plus row-level security |
| 4 | Cheap phones | Entry <60 s, home <2 s on 2 GB Android 9, APK <40 MB | Local-first reads, few dependencies |
| 5 | Operable by a small team | 99.5% availability, monthly restore | Modular monolith, one database |
| 6 | Changeable | Species, roles, plans without a new build | Configuration tables, feature flags |

When two conflict, the higher rank wins.

## 4. System context

```mermaid
flowchart LR
  W[Worker / supervisor] --> APP[Android app]
  O[Owner / partner] --> APP
  O --> WEB[Web dashboard]
  T[Technician] --> APP
  D[Dealer] --> WEB
  K[Knight21 admin / reseller] --> WEB
  APP --> P[(AquaFlow platform)]
  WEB --> P
  P --> N[SMS OTP, push, WhatsApp]
  P --> PAY[Razorpay / UPI]
  P -.identity, billing, messaging.- KF[Knight21 Flow - ADR-008]
```

## 5. Containers

```mermaid
flowchart TB
  subgraph Phone
    UI[Flutter UI] --> LDB[(Encrypted SQLite)]
    SYNC[Sync client] <--> LDB
  end
  BROWSER[Browser] --> NEXT[Next.js web]
  SYNC -->|HTTPS| NGINX
  NEXT -->|HTTPS| NGINX[nginx]
  NGINX --> API[NestJS API]
  API --> PG[(PostgreSQL)]
  API --> REDIS[(Redis queues)]
  API -->|signed URLs| S3[(Object storage)]
  REDIS --> WORKER[NestJS worker]
  WORKER --> PG
  WORKER --> S3
  WORKER --> OUT[Push, WhatsApp, SMS]
```

| Container | Responsibility | Does not |
|---|---|---|
| Android app | entry, local calculation, sync | decide permissions on its own |
| Web | owner reports, dealer view, admin | touch the database directly |
| API | authentication, authorisation, business rules, sync | run slow jobs in the request |
| Worker | alerts, reminders, PDFs, Excel, re-costing, summaries | serve user requests |
| PostgreSQL | system of record, tenant isolation | – |
| Redis | job queues, rate limits | hold anything that cannot be rebuilt |
| Object storage | photos, documents, reports | allow public access |

API and worker are one codebase started two ways.

## 6. API components

```mermaid
flowchart TB
  G[Guards: auth, tenant, plan, permission, scope] --> M
  subgraph M[Domain modules]
    identity --> farm --> crop --> entries
    entries --> inventory --> finance
    crop --> harvest --> finance
  end
  sync --> M
  M --> events[Outbox events]
  events --> alerting & reports
  platform[platform: plans, billing, admin]
```

| Module | Owns | Increment |
|---|---|---|
| identity | users, memberships, roles, scopes, teams | R1 |
| farm | branches, farms, ponds, equipment | R1, equipment R2 |
| crop | crops, stocking, preparation, transfers | R1, rest R2 |
| entries | feed, check tray, water, sampling, mortality, treatments, tasks | R1, tasks R2 |
| inventory | products, purchases, batches, stock movements | R1 |
| finance | cost ledger, payables, allocation, lease, partners, labour | R1, rest R2 |
| harvest | harvests, buyers, receipts, prices | R1, price board R2 |
| sync | operations, change log, review queue | R1 |
| alerting | limits, alerts, reminders, deliveries | R1, rules R2 |
| reports | summaries, comparisons, exports | R1–R2 |
| platform | plans, billing, flags, support, resellers | admin R1, billing R2 |

Dependency rules: modules call each other's public service only; only finance writes the cost ledger; only inventory writes stock movements; REST and sync reach the same service methods.

## 7. Key flows

**Daily entry:** worker saves → one local transaction writes the entry and an outbox operation → screen updates at once → sync pushes → server checks permission and duplicates → applies → other devices pull. Detail: [offline sync](../02-staff/offline-sync.md).

**Money:** credit purchase adds stock and a dealer payable → issue to pond moves stock and posts crop cost → harvest posts revenue → profit = revenue − crop cost. Detail: [money](../02-staff/money-and-calculations.md).

**Access:** OTP → pick company → short access token plus rotating refresh token → every request passes the guard chain → database enforces tenant again. Detail: [security](../02-staff/security-and-tenancy.md).

**Water alert:** reading outside the pond's limit → phone shows it immediately → on sync the server creates one alert → push, and WhatsApp for important ones.

## 8. Deployment (pilot)

| Part | Where |
|---|---|
| nginx, web, API, worker, PostgreSQL, Redis | one VPS in an Indian region, Docker Compose |
| Photos and files, database backups and WAL archive | managed object storage off the VPS |
| Uptime check | a service outside the VPS |
| Environments | development, staging, production |

Targets (proposed): recovery point 15 minutes, recovery time 4 hours, 99.5% monthly availability. Add a second server when API p95 stays above 500 ms, the availability target rises, or report jobs delay alerts.

## 9. Capacity (NFR-12, my assumptions)

| Load | Estimate |
|---|---|
| Entry rows: 20,000 ponds × about 15 | ~300,000 a day, ~3.5 a second average; design for 100 a second in sync bursts |
| Yearly entry rows, all ponds active | ~110 million upper bound; plan partitioning before 50 million |
| Photos: 2 per pond per day at 300 KB | ~12 GB a day upper bound; compress, set lifecycle rules |

Storage, restore time and correctness are the constraints, not request rate.

## 10. How the non-functional targets are met

| NFR | Mechanism | Proof |
|---|---|---|
| Offline | local database, outbox | sync test suite |
| Speed, entry time | local reads, one-screen quick entry | device fixture, timed field test |
| APK size | split per ABI, few dependencies | CI size check |
| Language | localisation files | native review |
| Security | OTP, PIN, encrypted database, TLS | security tests |
| Data ownership | export and deletion jobs | runbook test |
| Backup, availability | WAL archive, external monitor | monthly restore drill |
| Alert speed | measured from server receipt (G-33) | latency probe |

## 11. Leaving room for AI and IoT

Do now, because retrofitting is costly: every entry has a `source` field; entries are written through one service per type; notification channels sit behind an interface. Do **not** build AI or device tables, services, brokers or a time-series extension yet.

## 12. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Scope exceeds capacity (56 P1 requirements remain) | High | staged increments, cut order |
| Sync defects corrupt money | Severe | build sync first, randomised tests, reconciliation job |
| Farmers do not enter data daily | Severe | 60-second flow, reminders, field tests from week 2 |
| Domain values wrong | High | named adviser signs limits and tables |
| Funded competitors, some with AI and devices | Medium | win on accounts, simplicity, price; revisit deferral with pilot evidence |
| WhatsApp cost | Medium | per-company metering and caps |
| Legal and data protection gaps | High | review before pilot (G-41) |

## 13. Decisions still open

Identity source (ADR-008) · cost-posting, valuation and allocation rules · object storage and SMS providers · shrimp only for R1 (recommended) · product name · pricing.
