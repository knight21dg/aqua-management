# Gap and conflict register

Sources: **PRD** = *Knight21 AquaFlow Requirements Document* (16 pages). **DEV** = *Aqua Farm Management Developer Document (Advanced)* (22 pages). Both dated 23 Nov 2026.

Severity: **S1** blocks build or causes wrong money/data. **S2** causes rework if not decided before the affected sprint. **S3** clean-up.

**Scope change, 27 Nov 2026:** AI and IoT are deferred (ADR-014). G-34, G-39 and G-40 are parked, as are the device parts of G-33. Findings and counts describe the source documents as written.

Every "Resolution" is a proposal until the owner column signs it off. PO = product owner, TL = technical lead, DA = domain adviser.

## 1. Scope and plan conflicts

| ID | Sev | Finding | Source | Proposed resolution | Owner |
|---|---|---|---|---|---|
| G-01 | S1 | 57 of 122 functional requirements are P1, due in weeks 1–4 with a listed team of 5 developers and 1 QA (AI developer joins week 7). Multi-tenancy and offline sync also sit inside those weeks. This is not achievable at release quality. | PRD §15; DEV §13 | Split R1 into a week-4 demo slice and a week-10 pilot release. See [delivery plan](../03-senior/delivery-plan.md). | PO |
| G-02 | S1 | Release calendars differ. PRD: 3 releases (wk 1–4, 5–10, 11–16). DEV: 4 phases (1–4, 5–8, 9–12, 13–16). Voice entry and feed advice are wk 5–10 in PRD, wk 9–12 in DEV. | PRD p14–15; DEV p15–16 | One calendar, owned by the delivery plan. | PO, TL |
| G-03 | S1 | PRD P1 includes medicines, stock, dealer ledger, teams and scopes, reports. DEV phase 1 leaves out inventory and dealer ledger (phase 2) and does not name medicines. DEV §22 then adds branches, teams, import and demo to phase 1. | PRD p14; DEV p15, p22 | PRD priority wins; DEV phase table is rewritten. | TL |
| G-04 | S2 | Excel import is P2 (ACC-08) but DEV puts import in phase 1. Branch features are split: ORG-01/03 P1, "branches" listed under release 2. | PRD ACC-08, ORG-01..05; DEV p22 | Hierarchy and scope model in R1; branch manager views and import in R2. | PO |
| G-05 | S1 | RPT-02 (P1) requires lease, partner share and labour reports. The data for them is P2 (MNY-07, 08, 09). | PRD p7, p10 | Split RPT-02: P&L, cost break-up and dealer ledger P1; the rest P2. | PO |
| G-06 | S1 | MNY-03 (P1) needs expected profit on any day. No formula exists, and the price board it depends on is HRV-05 (P2), while ADM-07 (P1) already lists a daily price board. | PRD p7–8, p13; DEV §7 | R1: owner types an expected price per count. R2: price board. Formula in [calculations](../02-staff/money-and-calculations.md). | PO, DA |
| G-07 | S2 | Web dashboard is in scope and in release 2, and super admin (ADM-02, 07) is P1, but no requirement ID describes the web dashboard. Under the change-control clause it has no baseline. | PRD §1, §14–15 | Add WEB-xx requirements before sign-off. | PO |
| G-08 | S2 | Features in DEV with no PRD ID: nearby-farm benchmark, bank and insurance export, in-app support tickets, coupons, usage metering beyond AI, technician prescription-to-task flow. Change control would turn each into a Change Request. | DEV §4, §21–22 | Add IDs or mark explicitly deferred. | PO |
| G-09 | S2 | PRD says "seven kinds of users" and lists eight (branch manager added). Alerts also address "store keeper" and "accountant", and the price board accepts "approved buyers"; none are roles. | PRD §2; DEV §2, §4, §19 | Ship a permission catalogue with default role templates; see [security](../02-staff/security-and-tenancy.md). | TL |
| G-10 | S3 | DEV says "about 30 tables" but names 57 in §9 and 4 more in §16. Modules in §17–19 need further tables. Plan for about 75. | DEV p9–11, p18 | Re-estimate backend effort on the real count. | TL |
| G-11 | S3 | DEV says 18 standard reports; the list contains 19, plus the traceability report. | DEV §20 | Fix the count; map each report to RPT-xx. | PO |
| G-12 | S2 | 14 screens are listed. Missing: sign-up wizard, branches/teams/scopes, shift handover, nursery transfer, equipment, biosecurity, dealer view, notification settings, import. | DEV §11 | Produce a full screen map in sprint 0. | TL |
| G-13 | S2 | API table covers about half the product: nothing for branches, teams, scopes, invites, import, tasks, lease, labour, notifications, billing, admin, corrections. | DEV §10 | Module-by-module OpenAPI contract before each sprint. | TL |

## 2. Data, sync and money

| ID | Sev | Finding | Source | Proposed resolution | Owner |
|---|---|---|---|---|---|
| G-14 | S1 | "Append-only daily entries never conflict" is true for rows, not for facts. Two phones can record the same meal offline, doubling feed, stock issue, cost and FCR. | DEV §8 | Natural key per entry type plus a review queue. See [offline sync](../02-staff/offline-sync.md). | TL |
| G-15 | S1 | Entries are append-only, yet supervisors correct them (OPS-13) and rows carry `updated_at`/`deleted_at`. | PRD OPS-13; DEV §8 | Corrections are new revisions that supersede the old row. | TL |
| G-16 | S1 | Money is "hidden by permission", but an offline-first app that computes profit on the phone must hold cost data. Hiding screens is not enough on a worker's phone. | DEV §2, §8; PRD ORG-07, 10 | Financial columns live in separate tables that are never synced to users without the money permission. | TL |
| G-17 | S1 | Cost can be counted twice: a credit purchase, the stock issue to a pond, and a manual expense in category feed/medicine can all describe the same rupee. Same risk for labour and power. | PRD INV-03/04, MNY-01 | One cost ledger with a single posting source per category. Purchase is stock plus payable, not cost. | PO, TL |
| G-18 | S1 | Inventory valuation method is not stated. Offline issues can drive stock negative. | DEV §3 | FIFO by batch, calculated on the server; negative stock allowed and flagged. | PO |
| G-19 | S1 | Running cost per kg is "cost so far / biomass". After a partial harvest, biomass excludes harvested fish but cost includes them, so cost per kg is overstated. | DEV §7 | cost so far / (harvested kg + live biomass). | DA |
| G-20 | S2 | Undefined cases: DOC on stocking day (0 or 1), ABW and ADG before first sampling, FCR for mid-crop start and nursery transfer, price for counts between board points, rounding of split costs. | DEV §7 | Rules proposed in calculations doc. | DA, PO |
| G-21 | S2 | Lease is per acre per period; crops run for months with fallow gaps. No proration rule. Biomass-based splitting has no "as of" date. | DEV §4; PRD MNY-02, 07 | Daily proration; allocation basis is snapshotted at posting. | PO |
| G-22 | S1 | "One shared calc library used by backend and offline app" cannot be one codebase: the backend is TypeScript, the app is Dart. | DEV §7–8 | Two implementations, one golden test-vector file, CI fails on any difference. ADR-004. | TL |
| G-23 | S2 | Last-write-wins has no defined clock. Cheap phones have wrong clocks. | DEV §8 | Order by server apply sequence; device time is data, not authority. | TL |
| G-24 | S1 | Pull "after the last server cursor" loses rows if sequence numbers commit out of order, and never backfills history when a user's scope widens or purges it when scope narrows. | DEV §8, §16 | Commit-ordered change log and a scope version that forces resync. | TL |
| G-25 | S2 | Late offline entries can arrive for a closed (read-only) crop. Two devices can open a crop on the same pond. | PRD FRM-03, 07 | Review queue; unique partial index on active crop. | TL |
| G-26 | S2 | "Every record belongs to one crop of one pond" is false for purchases, dealer payments, leases, equipment, visitor logs and farm expenses. | PRD §4 | Restate: every *cost* reaches a crop or stays visibly as unallocated overhead. | PO |
| G-27 | S2 | Nursery transfer "closes or reduces the source crop" and carries cost; closed crops are read-only; transfers can be one-to-many. Fish ponds hold mixed species in a one-crop-per-pond model. | DEV §17 | `crop_transfers` and `crop_species` tables from the first migration. | TL |

## 3. Multi-tenancy and identity

| ID | Sev | Finding | Source | Proposed resolution | Owner |
|---|---|---|---|---|---|
| G-28 | S1 | "Every table carries tenant_id" conflicts with global users, global masters, technicians serving many companies and resellers. | DEV §9, §12; PRD ACC-06, ORG-09 | Three table classes: platform, tenant, link. | TL |
| G-29 | S1 | A dealer "sees the same ledger" across companies and posts deliveries, which also duplicates the farmer's own purchase entry. | DEV §4; PRD MNY-06 | Explicit dealer link grant; dealer posts a *proposed* delivery that the farmer accepts. | PO |
| G-30 | S1 | Identity ownership conflicts. DEV reuses Hub21 auth, OTP, admin; PRD says login, billing and messaging are shared with Knight21 Flow. | DEV §8; PRD §15 | Decide in sprint 0. ADR-008. | PO, TL |
| G-31 | S1 | Offline behaviour of revocation is undefined: 15-minute access token, multi-day offline use, remote logout, unsynced data on a lost or removed user's phone. A 4-digit PIN alone cannot protect the database key. | DEV §10, §12 | Offline lease, Keystore-held key, quarantine for late pushes. | TL |
| G-32 | S2 | Plans: Free is "2 ponds, 1 user" while onboarding creates N ponds and invites staff, for farms of 5–200 acres. Trial rules and downgrade behaviour are partly defined. | DEV §12, §21 | Trial = Pro limits for 30 days; downgrade never hides or deletes data. | PO |

## 4. Alerts, IoT, AI, operations

| ID | Sev | Finding | Source | Proposed resolution | Owner |
|---|---|---|---|---|---|
| G-33 | S1 | Critical alert must reach the phone within 60 s of the *reading*. Sensors report every 5–15 min; the warning rule waits 10 min; manual readings can be offline for hours. | PRD NFR-11; DEV §6 | Measure from server receipt; critical rules have zero duration; offline manual readings alert on the device at once. | PO, TL |
| G-34 | S1 | **Deferred.** Auto-start of aerators runs in the cloud, but the PRD assumes weak or no network at ponds. It fails when most needed. No stale-command expiry or motor protection is specified. | DEV §6; PRD §15 | Safety rule executes on the pond controller; commands carry expiry; physical override. | TL |
| G-35 | S2 | Goal 4 promises call alerts; voice escalation is P3. | DEV §1; PRD NTF-02 | State R1 channels as push and WhatsApp. | PO |
| G-36 | S2 | Withdrawal period: DEV "blocks" harvest, PRD "warns". Medicines are P1 but the warning is P2. No banned-substance control for export traceability. | DEV §3; PRD OPS-08 | Warn, require owner reason, audit; move warning to R1; add banned flag on products. **Built 26 December:** products are matched to a list by name and contents instead of a flag (`packages/calc-spec/banned-medicines.json`, sources inside); a banned dose is saved and audited, not refused. The technician must still approve the list. | DA, PO |
| G-37 | S1 | Only DO, pH, temperature and transparency have default limits, while OPS-04 (P1) alerts on all values. | DEV §6; PRD OPS-04 | DA supplies the rest in sprint 0; no limit means no alert, shown as "not set". | DA |
| G-38 | S2 | Single VPS with Docker Compose against 99.5% monthly (about 3.6 h downtime). Daily backup and point-in-time recovery are both mentioned; no RPO or RTO. | DEV §8, §22; PRD NFR-09, 10 | RPO 15 min, RTO 4 h, off-site WAL and object storage. | TL |
| G-39 | S2 | **Deferred.** Voice acceptance of "9 of 10 test phrases" is too small a sample. Feed regression needs 50+ crops that will not exist within the plan. | DEV §5, §13 | 200-utterance evaluation set; rule table only until data exists. | TL |
| G-40 | S2 | **Deferred.** Chat assistant "answers from the farm's data": scope and money permission for its tools are not stated. | DEV §5 | Tools call report APIs with the asking user's token; no write tools. | TL |
| G-41 | S2 | Account deletion conflicts with audit log and tax-invoice retention. Consent, SMS template registration and WhatsApp opt-in are not covered. Confirm with a lawyer (India DPDP Act, TRAI DLT, GST). | PRD NFR-08; DEV §22 | Legal review before pilot. | PO |
| G-42 | S3 | Undecided choices left in the design: Riverpod/Bloc, Prisma/TypeORM, EMQX/Mosquitto, Sentry/GlitchTip. Weather data provider and voice-call provider are unnamed. | DEV §8, §22 | See [decisions](../01-principal/decisions.md). | TL |

## 5. Open business questions (from the documents)

Product name · pricing unit and free-plan limit · shrimp only or fish in release 1 · first sensor vendor, resale or own brand · named domain adviser.

DEV §15 also states competitor figures came from search summaries and must be re-checked before sales use.
