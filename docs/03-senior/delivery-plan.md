# Delivery plan (proposed re-baseline)

The documents promise all P1 in 4 weeks and everything in 16. This plan keeps a week-4 demo and moves the rest. AI and IoT are deferred, leaving 103 requirements. **Dates are my engineering estimate, not a measurement**; recalculate from real velocity after sprint 2.

Team: 2 Flutter, 2 backend, 1 web, 1 QA, part-time domain adviser. No AI developer is needed for this scope.

| Increment | Target | Contents | Exit test |
|---|---|---|---|
| Sprint 0 | 1 week, before week 1 | decisions, adviser, farm visits, spikes, CI | blockers closed |
| R1a demo | week 4 | daily loop end to end, offline, Telugu, demo farm (21 requirements) | a seeded 100-day crop entered offline matches a hand calculation |
| R1b pilot | week 10 | rest of P1: stock, dealer ledger, medicines, scopes, teams, alerts, reports, super admin (36) | 2 farms use it daily for 2 weeks |
| R2 business | week 18 | P2: import, lease, partners, labour, tasks, billing, web, price board, simulator (36) | paid pilot; one crop closed and reconciled |
| R3 completion | week 24 | remaining P3: traceability, fish, reseller, white-label and others (10) | reseller onboards a company; traceability report accepted |

Prioritise R3 from pilot evidence.

## Sprint 0

- [ ] Visit 3 farms and a feed dealer; collect paper books and spreadsheets.
- [ ] Sign domain adviser; get vannamei feeding table, survival curve, water limits.
- [ ] Decide ADR-008 identity; accept other ADRs.
- [ ] Sign off cost posting, valuation and allocation rules.
- [ ] Spike: sync (including scope change) on a 2 GB phone.
- [ ] Spike: encrypted database, APK size, Telugu fonts, Telugu PDF.
- [ ] Move to Node 24; decide framework major upgrades; review audit advisories.
- [ ] Full screen map and Telugu glossary.
- [ ] Start SMS template registration and WhatsApp template approval (long lead).
- [ ] Remote repository, first CI run, staging, backups with one restore.
- [ ] Add missing PRD requirement IDs, record the AI and IoT deferral, then sign the PRD.

Already started by the scaffold: repository layout, calculation libraries with shared test vectors, first schema with tenant isolation tests, app shell in three languages.

## Sprints

| Sprint | Weeks | Backend | Mobile | Web / QA |
|---|---|---|---|---|
| 1 | 1–2 | tenancy, OTP, farm, pond, crop, sync push/pull | local database, outbox, login, wizard, pond cards | admin shell for species masters / isolation and sync tests |
| 2 | 3–4 | entries, sampling, harvest, simple expenses, calc library | quick entry, sampling, pond summary, demo data | calc verification, field timing → **R1a** |
| 3 | 5–6 | cost ledger, products, purchases, stock FIFO | stock, issue, expenses | masters, tenant list |
| 4 | 7–8 | dealer ledger, medicines, scopes, teams, corrections, review queue, audit | review tray, corrections, simple worker mode | scope matrix tests |
| 5 | 9–10 | alerts, reminders, reports, PDF and Excel | charts, alerts, ledger statement share | performance, Telugu review → **R1b** |
| 6–9 | 11–18 | R2 modules, contract first | R2 screens | dashboard, dealer view, billing → **R2** |
| 10–12 | 19–24 | traceability, fish, reseller | fish entry, documents | reseller panel, load tests → **R3** |

## Critical path

Domain values → calculation library → entries → cost ledger → profit. Sync engine → every screen. Start both in week 1; neither can be added later.

## Cut order if sprint 2 slips

1. Check-tray suggestion (OPS-02).
2. Crop status beyond stocked and harvested.
3. Demo content breadth.

Never cut: tenant isolation, sync idempotency, calculation tests, backups.
