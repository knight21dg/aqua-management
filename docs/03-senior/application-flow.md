# Application flow: analysis and design

Written 3 December 2026 against the owner's "Mobile Application Development Prompt" (called **the prompt** here). It covers the steps its section 11 asks for before code. Status: **proposed**; nothing here is built unless marked built. It does not replace [status](status.md) or [traceability](traceability.md).

## 1. Decisions needed first

The prompt also says: no unapproved architectural changes. These points conflict with what is built or was decided earlier.

| # | The prompt says | Today | Recommendation |
|---|---|---|---|
| D1 | Telugu is the default | English is the default on phone and web (your instruction of 2 December) | Keep English until you say otherwise; or default Telugu on the phone only, where workers are |
| D2 | SQLite with Drift | encrypted SQLite through the `sqlite3` package (ADR-015) | keep: working and tested; Drift would be a rewrite with no user benefit |
| D3 | TimescaleDB | plain PostgreSQL | add only with sensors (phase 4) |
| D4 | Python FastAPI AI service | none; AI deferred (ADR-014) | decide in phase 3; many features can call a model API from NestJS |
| D5 | AI assistant and voice in the module list, phase 3 | experiment only (`apps/mcp`) | keep in phase 3 |
| D6 | Voice-call escalation | planned last (NTF-02, P3) | push first, WhatsApp second, calls after both are reliable |
| D7 | Redis and BullMQ | Redis runs locally, not used by code | add with the task engine (phase 2) |
| D8 | Task engine in phase 2 | not built | agreed; it needs roles and push notifications first |
| D9 | "Super admin mainly on web" | no admin panel | web only; no admin screens in the phone app |

Also still open from before: how login works (ADR-008), SMS and WhatsApp providers, and an adviser to approve water limits, feed figures and survival.

## 2. Where the project stands

### By module (prompt section 4)

| Module | State | Built | Missing |
|---|---|---|---|
| 1 Authentication | Partial | OTP, sessions, company sign-up, encrypted phone database | PIN, remote logout, invites, a real SMS sender |
| 2 Farm | Partial | farms, ponds | branches in use, map location, editing and removal |
| 3 Crop | Partial | start, stock, close, final harvest undo, owner reopens a closed crop | opening balances for a running crop, nursery, fish |
| 4 Feeding | Partial | meals, check tray, suggestion | feeding schedules |
| 5 Water | Mostly | all readings, safe ranges, phone alerts | server-side judging, stored alerts |
| 6 Sampling | Built | ABW, count, ADG, biomass | survival curve (deaths only today) |
| 7 Mortality and health | Partial | counts and symptoms | photos, observations |
| 8 Inventory | Mostly | products, purchases, issues, FIFO cost, stock counts, low stock and expiry warnings on screen | messages for low stock, transfers |
| 9 Expenses | Partial | per crop, dealer ledger | farm-level split, lease, labour, partners |
| 10 Harvest | Partial | weight, count, price, buyer name, deductions | buyer payments and dues |
| 11 Tasks | **Not built** | | everything |
| 12 Alerts | Partial | water alerts on the phone, daily reminder | server alerts, acknowledgement, escalation, history |
| 13 AI | Not built | | deferred |
| 14 Reports | Partial | web dashboard, comparisons, CSV, print | PDF, Excel |
| 15 Notifications | Not built | local reminder only | push, WhatsApp, calls |

### By role (prompt section 3)

Only **Farm Owner** exists. The database has memberships with a role name, and one permission list for `owner`. Supervisor, worker, technician, partner, dealer, other members and super admin have no permissions, scopes or screens.

### Metrics asked of the owner dashboard

Built on web: farms, ponds, running crops, cost, income, expected and realised profit, cost per kg, FCR, survival, water alerts. Missing because tasks do not exist: pending tasks, overdue tasks, worker completion rate.

## 3. Database design

Built: `users, tenants, memberships, branches, farms, ponds, crops, records, money_records, products, dealers, farm_settings, otp_challenges, sessions, refresh_tokens, applied_ops, tenant_counters, change_log`. Every company table has `tenant_id` and forced row-level security.

New tables, in the order needed. All carry `tenant_id`; ids may be made on the phone.

| Group | Table | Key columns | Notes |
|---|---|---|---|
| Access | `roles` | key, name, is_template | configurable; no role names in code |
| | `role_permissions` | role_id, permission | |
| | `member_scopes` | membership_id, kind (company, branch, farm, pond, team), target_id | several rows add up |
| | `teams`, `team_members` | lead, farm | |
| | `invites` | mobile, role_id, scopes, expires_at, accepted_at | |
| | `audit_log` | who, what, entity, before, after, at | insert only |
| Tasks | `task_templates` | name, type, pond or farm, species, crop stage, DOC range, time, deadline minutes, priority, assignee rule, needs_verification | the schedule |
| | `tasks` | template_id, farm_id, pond_id, crop_id, assignee, scheduled_at, deadline_at, priority, status, record_id, submitted_at, verified_by, verified_at, note, delay_reason | one per occurrence; unique (template_id, scheduled_at) |
| | `task_events` | task_id, from, to, by, at, reason | history, including reassignment |
| | `attachments` | owner type and id, file key | needs file storage |
| | `attendance`, `handovers` | person, day, in, out; pond, from, to, note, acknowledged_at | |
| Alerts | `alert_rules` | type, condition, severity, escalation steps | per company |
| | `alerts` | rule, pond, severity, state, opened_at, acknowledged_by, resolved_by, resolution | one open per rule and pond |
| | `notification_attempts` | alert_id or task_id, person, channel, sent_at, status, provider id | every attempt |
| | `device_push_tokens` | user, device, token | |
| Health | `observations`, `prescriptions` | technician, pond, text, photos; status (proposed, approved, rejected), approved_by | |
| Money | `buyers`, `buyer_receipts` | harvest, amount | dues per buyer |
| | `partners`, `partner_shares`, `capital_entries`, `settlements` | share in basis points | investor screens |
| | `leases`, `lease_dues`, `labour_entries` | | |
| Dealer | `dealer_links`, `deliveries` | dealer user to company, explicit grant | a dealer sees only its own ledger |

```mermaid
erDiagram
  TENANT ||--o{ MEMBERSHIP : grants
  MEMBERSHIP }o--|| ROLE : has
  MEMBERSHIP ||--o{ MEMBER_SCOPE : limited_by
  FARM ||--o{ POND : has
  POND ||--o{ CROP : "one active"
  CROP ||--o{ RECORD : holds
  TASK_TEMPLATE ||--o{ TASK : creates
  TASK }o--|| CROP : for
  TASK }o--o| RECORD : completed_by
  TASK ||--o{ TASK_EVENT : history
  ALERT_RULE ||--o{ ALERT : raises
  ALERT ||--o{ NOTIFICATION_ATTEMPT : sends
```

## 4. Roles and permissions

Permissions are fixed names in code; roles are rows that group them, so a new role needs no release (ORG-06). Scope says **where**, permission says **what**; both are checked on the server, and the sync feed is filtered the same way.

New permissions beside the built six: `entry.correct, entry.verify, task.manage, task.do, attendance.mark, staff.manage, role.manage, report.view, report.export, harvest.record, health.observe, health.prescribe, health.approve, stock.issue, stock.purchase, invest.own, dealer.own, audit.view, platform.admin`.

| Can… | Owner | Partner | Branch mgr | Supervisor | Worker | Technician | Dealer | Storekeeper | Accountant |
|---|---|---|---|---|---|---|---|---|---|
| Manage farms and ponds | ✓ | | branch | | | | | | |
| Start and close crops | ✓ | | ✓ | if granted | | | | | |
| Enter daily records | ✓ | | ✓ | ✓ | assigned ponds | water, health | | | |
| Correct or verify entries | ✓ | | ✓ | ✓ | | | | | |
| Create and assign tasks | ✓ | | ✓ | ✓ | | follow-ups | | | |
| Do tasks | ✓ | | ✓ | ✓ | own | own | | own | |
| See money | ✓ | own share only | if owner allows | if granted | **never** | | own ledger | if granted | ✓ |
| Edit money | ✓ | | if granted | | | | | | ✓ |
| Buy stock / issue stock | ✓ / ✓ | | ✓ / ✓ | – / ✓ | | | deliveries | ✓ / ✓ | – |
| Prescribe | | | | | | ✓ | | | |
| Approve a prescription | ✓ | | ✓ | ✓ | | | | | |
| Manage members and roles | ✓ | | branch members | | | | | | |
| Read the audit log | ✓ | | | | | | | | |

"Maintenance technician", "landowner" and "team leader" are templates built from these permissions. Super admin is a platform role outside any company, with company data only through a consented, time-limited, logged grant.

## 5. Screens and flows

### Phone navigation by role

| Role | Bottom bar | First screen |
|---|---|---|
| Owner | Home · Ponds · Tasks · Alerts · More | pond cards with attention list |
| Supervisor | Today · Ponds · Team · Alerts · More | overdue and waiting for verification |
| Worker | Today · My ponds · History | one big list of today's tasks |
| Technician | Visits · Ponds · Follow-ups | assigned client farms |
| Partner | Investment · Statements | own share only |
| Dealer | Farmers · Deliveries · Ledger | balances |

Built (29 Dec 2026): Owner and manager Home · Ponds · Tasks · Alerts · More; accountant Home · Ponds · Stock · Parties · More; supervisor Tasks · Ponds · Stock · Alerts · More; worker and technician Tasks · Ponds · Alerts · More; storekeeper Stock · Ponds · Alerts · More. The bar follows permissions, not role names (`tabsFor` in `home_screen.dart`). History, partner and dealer bars are not built. Forms and details open over the bar with a back button.

The first page of every role has the person's name, the company and a bell on top. The bell lists what needs a look: entries to decide, water alerts, late tasks, ponds not recorded and low stock, each only for those allowed to see it. It is a list inside the app, not a push message. A thin strip above the bar says whether entries are sent; a tap sends them. A tap on the name opens the profile: own name (`PATCH /me`, needs network), mobile, company, language, sign out, and sign out everywhere (`POST /auth/logout-all`). The phone app uses blue; the website is still green.

"More" holds crops, stock, money, harvest, reports, members and settings. Screens a user may not use are not shown, and the server refuses them anyway.

### Joining

`Owner invites by mobile → person signs in with a code → sees the invite → accepts → picks company if several → role's first screen`

### A worker's task

```mermaid
stateDiagram-v2
  [*] --> Scheduled
  Scheduled --> Assigned
  Assigned --> InProgress : worker opens
  InProgress --> Submitted : saves the real entry
  Assigned --> Submitted : saves directly
  Submitted --> Verified
  Submitted --> Rejected : with a reason
  Rejected --> InProgress
  Assigned --> Cancelled : with a reason
```

- **Overdue is not a status.** It is true when the deadline passed with nothing submitted, and stays visible as "late" after submission. This keeps one status per task.
- **Reassigned is an event** in `task_events`; the task returns to Assigned.
- A task of an entry type is completed by the entry itself, so work is never typed twice.
- "Needs verification" is set per template; otherwise Submitted is final.

### Missed 7:00 feeding

```mermaid
sequenceDiagram
  participant S as Server
  participant W as Worker
  participant V as Supervisor
  participant O as Owner
  S->>W: reminder before the deadline
  Note over S: 7:30, no record received
  S->>W: task marked late
  S->>V: "No feeding record received for Pond 1"
  S->>O: only if still open after the set time
  W->>S: feeding record (with its real time) or reason for delay
  V->>S: verifies and closes the alert
```

Wording is always "no record received", never "feeding not done": the phone may be offline. A record made offline before the deadline closes the alert when it syncs, using its own timestamp. The phone also reminds locally, with no network.

Critical alerts are timed from when the server receives the reading (60 s to the push provider). A low reading typed offline turns red on that phone immediately.

### Other flows

| Flow | Steps |
|---|---|
| Daily entry (built) | pond → daily entry → save on phone → sync |
| Stock (built) | purchase → store → use on pond → cost |
| Prescription | technician proposes → owner or supervisor approves → becomes tasks → medicine entry records withdrawal |
| Harvest and payment | harvest → buyer dues → receipts → settled |
| Partner share | crop closed → profit → share → settlement recorded → statement |
| Dealer | delivery recorded → farmer confirms → ledger → payment |

## 6. API contracts

Built: `POST /auth/otp/send · /auth/otp/verify · /auth/refresh · /auth/tenants/switch · /auth/logout`, `GET /me`, `POST /tenants`, `GET /farms`, `POST /sync/push`, `GET /sync/pull`. Sync operations: farm, pond, settings, crop (start, stock, close, recost), record and money (create, void, accept), product and dealer.

Rule: anything done in the field is a **sync operation** (works offline, applied once by `opId`). Administration that needs a network is **REST**. Errors keep `{code, message:{te,en}, fields}`. An OpenAPI file will be generated before the new endpoints are written.

| Contract | Kind | Permission | Body → result |
|---|---|---|---|
| `GET /members`, `PATCH /members/:id`, `DELETE /members/:id` | REST | staff.manage | role and scopes → member |
| `POST /invites`, `GET /me/invites`, `POST /invites/:id/accept` | REST | staff.manage / signed in | mobile, roleId, scopes → invite |
| `GET/POST/PATCH /roles` | REST | role.manage | name, permissions → role |
| `task.template.save` | sync | task.manage | template → applied |
| `task.assign`, `task.cancel` | sync | task.manage | taskId, assignee or reason |
| `task.start`, `task.submit` | sync | task.do (own) | taskId, recordId or note, at |
| `task.verify`, `task.reject` | sync | entry.verify | taskId, reason |
| `alert.ack`, `alert.resolve` | sync | in scope | alertId, note |
| `attendance.mark`, `handover.write`, `handover.ack` | sync | attendance.mark | |
| `observation.create`, `prescription.propose`, `prescription.decide` | sync | health.* | |
| `POST /devices/push-token` | REST | signed in | token |
| `POST /files` | REST | by owner entity | signed upload address |
| `GET /reports/:type` | REST | report.view | filters → file |
| `GET /audit` | REST | audit.view | filters → entries |

**Scope change:** when a person's scope changes, the server tells their phone to resync from the start and the phone removes what it may no longer hold (G-24).

## 7. Acceptance criteria

### The prompt's targets and how each is proved

| Target | Proof |
|---|---|
| Onboarding under 5 minutes | timed with 5 farmers |
| Daily pond entry under 60 s | timed field test |
| Dashboard under 2 s | 50-pond, 120-day data on a 2 GB Android 9 phone |
| Critical alert within 60 s | measured from server receipt to push provider, 95th percentile |
| Entry screens work offline | automated sync tests plus aeroplane-mode run |
| No lost or duplicate records | randomised two-phone sync tests |
| Voice 9 of 10 | at least 200 recorded phrases, not 10 (G-39) |
| Product measures (active users, completion %) | needs usage events; none are collected yet |

None of the timed or field targets has been measured.

### For the next slices

| Slice | Done when |
|---|---|
| Roles and scopes | a test calls every route as every role; a worker's phone database holds no money row; removing a scope removes the data on next sync |
| Invites | invited person signs in and lands on the role's screen; an expired invite is refused |
| Tasks | schedule creates each task once; offline submit closes it; late flag matches the deadline in the farm's time zone |
| Alerts | missed task produces reminder, supervisor and owner steps at set times, each once, all attempts stored; a restart loses no timer |
| PIN | opens offline; locks after repeated wrong tries |

Required automated tests (prompt section 11): permissions, calculations (built), offline sync (built), duplicate prevention (built), task scheduling, alert escalation.

## 8. Order of work

| Step | Contents | Needs from you |
|---|---|---|
| 0 | commit finished work | your go-ahead |
| **1a** | roles, permissions, scopes, invites, audit log | confirm the matrix in section 4 |
| 1b | worker simple mode, supervisor correction and verification | |
| 1c | PIN, remote logout, opening balances, pond editing | |
| 1d | deployment, backups, SMS sender, signing key | login decision, providers, hosting |
| 2a | task templates and tasks, phone reminders | sample schedules from a farm |
| 2b | server alerts, push, escalation | Firebase project |
| 2c | buyer dues, lease, labour, partners, dealer view, PDF and Excel | |
| 3 | AI (voice, assistant, screening) | adviser, recordings, consent |
| 4 | sensors, MQTT, automation | hardware choice |

Phase 1 in the prompt is **not complete**: permissions (1a, 1b) and PIN are missing. Roles come first because tasks, alerts and every role screen depend on them.

## Step 1a as built (3 December 2026)

- Roles are rows (`roles`), seeded per company: owner, manager, supervisor, pond worker, technician, storekeeper, accountant. The owner always has every permission.
- Permissions enforced: `farm.view, farm.manage, crop.manage, entry.create, entry.correct, stock.manage, money.view, money.edit, staff.manage, audit.view`. The others in section 4 arrive with their features.
- Differences from the matrix above: managers do not manage members yet; a storekeeper records a delivery (quantity, batch, expiry) and issues stock but never enters or sees a price; whoever may edit money adds the price and dealer later; partner and dealer roles do not exist yet.
- Scope: whole company, farms or single ponds. Branch and team scopes are not built.
- Sync sends a member only what they may see, and tells the phone to start again when that changes.
- Invitations are not sent by message: the person signs in with the number. An existing member's role is changed by inviting them again, or through the API.
- Not built: editing custom roles, an audit screen, changing a role with one button, wiping a removed member's phone before it next connects.

## Steps 1b and 2a, first part (3 December 2026)

Built: a daily schedule per pond (feed, check tray, water, mortality, sampling; time, minutes allowed, needs a check), a pond worker's first screen and a supervisor's first screen, both on real entries.

- A day's tasks are worked out from the schedule and the entries; no task rows are stored. A task is done by saving the real entry.
- States: still due, late ("no record received"), done, done late. A supervisor confirms or refuses entries that need it; refusing opens the task again with the reason. Nobody confirms their own entry.
- A worker can give a reason for a delay. A mortality check with none found is recorded as zero.
- Figures: done of scheduled; late; waiting for your check; on time (recorded in time, of tasks finished or past time); still to come; water alerts.
- Not built: assigning a task to one person, attendance, task history for past days, reminders and escalation per task, push or WhatsApp, server-side judging of lateness.
- Differences from section 3: `plans` and two columns on `records` replace `task_templates`, `tasks` and `task_events`. Stored task rows will be needed for assignment and escalation.

## Business types and packs (4 December 2026)

```mermaid
flowchart TD
  S[Mobile and code] --> N[Company name]
  N --> W[What is your work?]
  W -->|shrimp or fish farm| F[Farm, species, ponds]
  W -->|other work only| C[Company created]
  F --> C
  C --> P{Shrimp farm pack on?}
  P -->|yes| H[Role's own first screen]
  P -->|no| X[Coming soon]
```

Routes: `GET /company` (any member); `POST /company/packs`, `PUT /company/business-types`, `POST /company/branches` (`company.manage`); `GET /admin/companies`, `POST /admin/companies/:id`, `POST /admin/companies/:id/packs` (Knight21 staff). `GET /farms` belongs to `farm_shrimp`. The pack of each sync operation is in `apps/api/src/shared/packs.ts`; a new route or operation names its pack and is tested for a member without the permission, another company and the pack off.

## 9. Phase report so far

| Item | State |
|---|---|
| Implemented | OTP sign-up and sign-in, farms and ponds, crops, daily entries, stock and dealer ledger, expenses, harvest, water alerts, reminder, offline sync, web dashboard |
| Screens | phone: sign-in, set-up, ponds, pond, daily entry, forms, stock, dealers, alerts, review; web: overview or work to do, today, review, ponds and crops, comparisons, crop, farms, money, stock, team |
| APIs and database | section 6 and section 3; migrations 0001 to 0009 |
| Tests (4 December) | Node 93, database 74, phone 59 and the live test against a local API, Dart calculations 46: all pass |
| Outstanding and limits | see [status](status.md); nothing deployed; the latest phone changes were not rechecked on an emulator |
| Next | section 8, step 1a |
