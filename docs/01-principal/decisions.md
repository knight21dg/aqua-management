# Architecture decision records

All are **Proposed** until the technical lead accepts them, unless marked otherwise. See also [tech stack](tech-stack.md).

### ADR-001 Modular monolith
**Context:** 5–6 developers, modest throughput. **Decision:** one NestJS codebase, module boundaries enforced by lint rules; API and worker as two processes. **Rejected:** microservices (operational cost with no scaling need). **Cost:** one bad module can affect all; mitigated by the separate worker.

### ADR-002 Local-first app with operation-based sync
**Decision:** Drift (SQLite) is the app's read and write source; changes go out as idempotent operations; custom push/pull. **Rejected:** online-first with cache (fails NFR-01); third-party sync engines (evaluate in a 3-day spike; our scope filtering and review queue are the deciding tests). **Cost:** sync is ours to test and maintain.

### ADR-003 Immutable facts
**Decision:** daily entries, stock movements and ledger entries are never updated; corrections supersede or reverse. **Why:** satisfies OPS-13 and audit, removes most conflicts. **Cost:** every query reads the "current" view.

### ADR-004 Calculations: two implementations, one specification
**Context:** Dart and TypeScript cannot share source directly. **Decision:** versioned `golden-vectors.json` that both suites must pass. **Rejected:** Rust via FFI/WASM (new skill, build complexity); server-only calculation (breaks offline). **Revisit** if formulas churn heavily.

### ADR-005 Shared-database multi-tenancy with row-level security
**Decision:** `tenant_id` on tenant tables, forced RLS, application role without bypass, tenant set per transaction. **Rejected:** schema or database per tenant (1,000 tenants makes migrations costly).

### ADR-006 Prisma for data access
**Decision:** Prisma with SQL migrations kept in the repo; RLS and partial indexes written as raw SQL; every request runs in a transaction that sets the tenant. **Rejected:** TypeORM (weaker migration safety and typing). **Check in spike:** transaction-scoped tenant setting under connection pooling.

### ADR-007 Riverpod for app state
**Decision:** Riverpod over Drift streams. **Rejected:** Bloc (more ceremony for a database-driven UI).

### ADR-008 Identity ownership — OPEN
**Options:** (a) consume Knight21 Flow as the identity and billing provider, as the PRD states; (b) copy Hub21 auth modules into AquaFlow, as DEV implies. **Recommendation:** an internal identity interface; use whichever already supports mobile OTP, multi-tenant membership and offline-length refresh tokens. Needs a code review of both before sprint 1. **Current state (27 Nov 2026):** AquaFlow has its own provisional OTP and session code, with SMS delivery behind an `OtpSender` interface. The decision is still open; choosing (a) would replace this code.

### ADR-009 EMQX for MQTT — DEFERRED with IoT
**Decision:** EMQX for per-device credentials and topic ACLs at runtime. **Rejected:** Mosquitto (simpler, but dynamic device management needs more custom work). Confirm licence terms before adoption.

### ADR-010 Safety automation runs at the edge — DEFERRED, applies when IoT resumes
**Decision:** low-oxygen auto-start executes on the pond controller; the cloud configures and records. Hardware selection must require this. **Rejected:** cloud-only rules (G-34).

### ADR-011 Error tracking and monitoring
**Decision:** Sentry-compatible SDK; self-hosted GlitchTip or hosted Sentry chosen on data-residency and cost. Do not host the monitor only on the server it monitors.

### ADR-012 One server for pilot, with off-site recovery
**Decision:** existing VPS with Docker Compose; WAL archiving and files stored off the machine; scripted rebuild rehearsed monthly. **Targets:** RPO 15 min, RTO 4 h. **Revisit** at the triggers in the architecture document.

### ADR-013 Financial data physically separated
**Decision:** prices, unit costs and amounts live in finance tables, joined by ID, and sync only to permitted members. **Why:** column hiding cannot be trusted on a phone (G-16).

### ADR-014 AI and IoT deferred — Accepted (user instruction, 27 Nov 2026)
**Decision:** build the basic software first. AI-01 to AI-09 and IOT-01 to IOT-10 are not designed further or built. **Effect:** no Python service, MQTT broker, TimescaleDB or voice calls to build for them; 103 requirements remain. **Keep:** a `source` field on entries and notification channels behind an interface. **Follow-up:** record this as a change to the PRD. **Revisit** after the pilot.

### ADR-015 Generic record tables and a thin local store (amends ADR-002, ADR-006)
**Decision:** daily facts live in `records` and money facts in `money_records`, with a type, a natural key and a JSON payload validated per type on the server, instead of one table per type. The app uses the `sqlite3` package directly, encrypted with SQLite3 Multiple Ciphers, instead of Drift and SQLCipher. **Why:** one sync path and one conflict rule for every entry type; no code generation. **Cost:** payload shape is not enforced by the database; reporting queries read JSON; app queries are hand-written. **Revisit** when reports (R1b) or inventory need joins on payload fields: promote those types to columns or tables.

### ADR-016 Stock cost is derived, not posted — Proposed
**Decision:** stock receipts and uses are stored as entries; FIFO cost is computed from them by the shared calculation library. No cost ledger rows are posted for stock. **Why:** a bill or entry that arrives late changes the result without reversal postings, and phone and server cannot disagree about stored values. **Cost:** the server must run the same calculation before it can report cost; large histories are recomputed after each change on the phone. **Revisit** when server-side reports are built, or if a closed crop's cost must be frozen.

### ADR-017 Web dashboard reads the sync feed — Proposed
**Decision:** the first web dashboard is read-only. The Next.js server holds the session in `httpOnly` cookies and fetches the same feed the phone pulls; the browser computes figures with `packages/farm-ts`, which a shared fixture holds equal to the phone's Dart code. Styling is plain CSS with variables and the charts are hand-written; no UI, chart or data-fetching library is added. **Why:** no second set of read APIs or formulas to keep in step, and one write path. **Cost:** the whole history downloads on each load, and the crop rules exist in two languages. **Revisit:** when a load takes over about 2 s at pilot size (add server read models), or when the web must write.

Note (3 December 2026): at the user's request the web now writes too. It sends the same operations as the phone to `POST /sync/push`, so the server's rules and permissions stay in one place. It keeps no offline queue.

### ADR-018 Stock cost is fixed when a crop closes — Proposed (amends ADR-016)
**Decision:** at close the server stores the first-in-first-out cost of each stock use of that crop; phone and web show those figures. If today's bills would give another cost, both say so, and the owner may update it from the phone. **Why:** a reported profit must not move unseen, and a bill that arrives after closing must still be able to complete it. **Cost:** until updated, closed-crop costs and the store's value may not add up to what was bought. A crop closed offline shows live figures until it syncs.

Note (2 December 2026): the owner asked how to add AI and MCP. `apps/mcp` is an experiment on invented data; ADR-014 stands until the owner changes it.
