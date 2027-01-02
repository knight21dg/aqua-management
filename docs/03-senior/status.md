# Implementation status

As of 8 December 2026. Local development only: nothing is deployed, no SMS provider is connected, and no CI result has been checked.

## Audit of commit 95a6777 (2 December 2026)

| Finding | State |
|---|---|
| H1 mistaken final harvest cannot be undone | Fixed: removing it opens the crop (ADR rules in offline sync). A crop closed with "close crop" can be reopened by the owner since 5 December |
| H2 same purchase or money entered twice | Fixed: held for review |
| H3 typed expense stays when stock buying starts | Fixed: held for review; the rule is now per farm |
| H4 closed crop's profit changes silently | Fixed: stock cost fixed at close (ADR-018). Crops closed before this change stay live until updated |
| H5 lost refresh reply signs the user out | Fixed for retries within 60 seconds |
| H6 nothing can be deployed | Open: needs the identity decision (ADR-008), an SMS provider, hosting and a signing key |
| M1 to M7, L1 to L6 | Open |

## Roles and scopes (3 December 2026)

ACC-05 partial (invitation in the app; no WhatsApp, no team), ACC-06 done, ORG-03 partial (no branch scope), ORG-07 and ORG-10 done for what exists, ORG-11 partial (log kept; no screen), OPS-13 partial (supervisor correction enforced; no verification). Details in [application flow](application-flow.md).

## Daily tasks (3 December 2026)

OPS-10 partial (daily by time, not by day of culture), OPS-13 done for daily entries (confirm or refuse, history kept), ORG-08 done (worker's own first screen). No task reminders or escalation yet.

## Brand (3 December 2026)

The Android app opens with a short animation of the mark, the name and water (about 2.4 seconds; a tap skips it, and phones set to remove animations do not play it). The supplied AquaFlow logo is used for the Android launcher icon, start screen, sign-in and top bars, for the website's icon, sign-in page and menu, and on the design canvas. Files are in [`docs/brand`](../brand). They are cut from a 2000 × 667 raster image; a vector original is still needed for print and large sizes.

## Reopen a closed crop (5 December 2026)

First gap of stage 1. The owner can reopen a closed crop on the phone and the website while its pond has no newer crop (`crop.reopen`, kept in the audit log). The blueprint's operation table gives it to anyone with `crop.manage`; here it also needs `company.manage`, so it is the owner's alone. Reopening drops the stock cost saved at close; closing again saves it as it then stands. Server, shared library, website and app tests pass. The website button and dialog were tried on stubbed data; not tried signed in, or on a real phone. New Telugu and Hindi words need native review.

## Business types and packs (4 December 2026)

Stage 0 of the end-to-end blueprint of 4 December 2026, built on `main`. The branch and commit the blueprint describes as already built were not available, so this is a new build of that stage; the blueprint itself is not in the repository.

| Item | State |
|---|---|
| Twelve kinds of business at sign-up (phone) | Done; only a shrimp farm or fish farm is asked for a farm and ponds |
| Packs per company, switched by the owner; refused writes come back `pack_off`, refused pages `PACK_OFF` | Done for `core`, `network` and `farm_shrimp`. The others are listed as coming soon and cannot be switched on. `network` has a switch and does nothing yet |
| Company page on the website: kinds of business, packs, branches | Done |
| Knight21 admin page: companies, plan, pause, packs on, off and locked | Done; people are added to the admin list by hand ([security](../02-staff/security-and-tenancy.md)) |
| Phone for a company without the shrimp farm pack | A "coming soon" screen. Entries already waiting are still sent and any refusal is listed. A change made on the website reaches the phone at its next sync |
| Paused company | Server refuses with `COMPANY_SUSPENDED`; the phone keeps its copy and unsent entries and says the company is paused |

Where this differs from the blueprint:

- People are managed through `/members` and `/invites` and the website's Team page, not `/company/members`; adding a person without an invitation is not built.
- Role and permission names are those already in the code, including a storekeeper. Only `company.manage` was added. The partner, salesman and collection agent roles are not built.
- Branches can be added but nothing is limited to a branch.
- Parties: the server part is built (next section); the website and phone screens are not. The other later-stage operations are not built.
- The app still opens in English (owner decision of 2 December 2026); the website has no Hindi. New Telugu and Hindi words need native review.

## Parties, server part (7 December 2026)

Blueprint section 5.2. The `dealers` table became `parties` (migration 0010); every existing dealer kept its id and became a party of kind dealer, checked on a database that held a dealer before the migration.

| Item | State |
|---|---|
| Kinds: farmer, dealer, supplier, buyer, lab, technician, other; name, mobile, village, GSTIN, opening balance, credit limit | Done on the server |
| Operations `party.create`, `party.update`, `party.hide`, `party.show`; allowed with `money.edit`, kept in the audit log | Done; tests cover bad details, other companies and every role |
| Same mobile on two parties | Allowed (two shops of one owner); the screens are to warn |
| A party with entries | Cannot be deleted (no delete exists); hidden parties take no new purchases or payments (`party_hidden`) and keep their history |
| Phones and website that know only dealers | `dealer.create` still works and makes a party of kind dealer; dealers and suppliers are still sent as `dealer` rows, now with `hidden` |
| Opening balance | Counted in what is owed to a dealer or supplier, on the website and the phone (MNY-04); set once when the party is added |
| Statement | Website, 28 December 2026 (WEB-29): `partyStatement` in `packages/farm-ts` uses the same ledger entries as the balances. Entries waiting for review, and sales typed with the buyer's name but not put in the ledger, are left out and the page says how many. The PDF is made by the browser and attached to WhatsApp by hand; only the totals are written into the message |
| Not built | Connecting a party who is also on AquaFlow (stage 3); the statement on the phone app |

## Parties, website and phone screens (7 December 2026)

| Item | State |
|---|---|
| Website: Parties page under Business | List with kind, name, mobile, village, GSTIN and balance; filter by kind; search by name, mobile or village; hidden parties on request; add, change details, hide and show again. Offered to everyone who sees money; changing needs `money.edit` |
| Phone: Parties from the Stock screen | The same list, search and kind filter; a party's page with details, change, hide and show; a dealer or supplier opens its account. The Dealers list stays as the account view |
| Same mobile on two parties | Allowed; both rows say "Same number as another party" |
| Hidden parties | Left out of the dealer pickers for purchases and payments, kept in lists on request and in what is owed |
| Opening balance | Chosen as "we owe them" or "they owe us" and an amount when adding; cannot be changed later; counted in dealer and supplier balances. For other kinds it is shown as the balance |
| Tried | Shared library, website and phone tests; the website page and add form were looked at on the sample farm. Not tried signed in against a running server, or on a real phone. New Telugu and Hindi words need native review |

## Water alerts (8 December 2026)

| Item | State |
|---|---|
| Raised on the server | A water reading from today or yesterday outside the farm's safe range raises one alert per pond, reading and direction. The rules are the shared ones the website uses. A change of safe ranges re-checks the farm |
| Cleared | By a newer reading within range, by removing or refusing the bad one, or by closing the crop. An alert that nothing has replaced stays open; a pH swing drops after yesterday |
| Who is told | Critical: everyone who makes entries and covers that pond. Warning: those who check entries (owner, manager, supervisor). Not the person who entered the reading. Told again when it gets worse or is still bad on a later day |
| Acknowledge | "I have seen this" on the website's attention list and the phone's water alerts screen (`alert.ack`, needs `entry.create` at that pond, kept in the audit log). The screens show "Seen", not who |
| Sending | **No message reaches a phone yet.** Messages are queued; `ALERT_SENDER=console` prints them in development. A WhatsApp business provider has to be written and connected. A message older than 6 hours is not sent |
| Not built | Push notifications (needs a Firebase project and stored device tokens); reminders for missed entries to other people; a Telugu or Hindi message text |
| Tried | Server database tests, shared library, website and phone tests; the website button was looked at on the sample farm. Not tried signed in against a running server, or on a real phone. New Telugu and Hindi words need native review |

## Pond visits (31 December 2026)

| Item | State |
|---|---|
| What it is | A plan to visit a pond: reason, person, first day, length (up to 60 days) and how often. It can come from a water alert ("Plan visits") or stand alone. One open plan per alert |
| Who plans | `visit.manage`: owner, manager, supervisor, technician, for their own ponds. They see every visit there |
| Who visits | Anyone with `entry.create` at that pond. A worker receives only the visits given to them, and only while they still work at that pond. Accountant and storekeeper receive none; the server decides |
| A visit | What was found, and optionally what to do next. Written without network, sent later. Only its writer can change it. Water readings are entered as usual |
| The end | "Problem solved", "Stop visits" or more days. A plan whose days are over is listed until someone decides |
| Alerts | Planning does not clear an alert; only a reading within range does |
| Audit | Planning, writing, extending and closing are in the history |
| Not built | Photos, messages to the person who is sent, changing the person of a plan (stop it and plan again) |

## Website settings (2 January 2027)

| Item | State |
|---|---|
| Front page | Who is signed in, a search, and cards in groups: your account, farm, company, help. Only places the person may open are listed or found. The search works in English and Telugu |
| Profile | Name (can be changed), mobile number, role, company |
| Login and security | How sign-in works, and the phones and browsers signed in, each with a sign-out; or all at once. `GET /me/devices`, `DELETE /me/devices/:id`, own devices only. A device is known only as the phone app or a browser: its model is not stored |
| Language and display | Language, light or dark, colour |
| Company name | Changed on the Company page |
| Not built | Changing the mobile number, deleting an account, choosing which alerts to receive (no message leaves the system yet), the same pages in the phone app |

## Call and WhatsApp (8 December 2026)

| Item | State |
|---|---|
| Where | Website: Parties and Team. Phone: a party's page and the Members list. Not shown for yourself or without a mobile number |
| What happens | Opens the viewer's own dialler or WhatsApp. Nothing goes through AquaFlow, no message is written, and no business account is needed. The phone app uses `url_launcher` |
| Who can use it | Whoever can already see the list: parties need `money.view` over the whole company, the team needs `staff.manage`. A worker or technician has no number to call in the app |
| Tried | Shared library, website and phone tests; the website Parties page was looked at on the sample farm. The Team buttons were not seen (the sample farm has no members), and no real phone was used |

## Corrections and prices (8 December 2026)

Found by an end-to-end check and fixed.

| Item | State |
|---|---|
| A correction of a priced delivery or harvest | Needs `money.edit` and must carry the price again, else `price_needed`. Before, anyone allowed to correct the entry could take the price out of the accounts, without an audit entry |
| Accepting a correction that arrived late | Replaces whatever counts now, not only the entry it named, for records and money. Before, two corrections could both count |
| Removing an entry that was already corrected | Refused (`already_corrected`). Before, it said done and the correction still counted |
| Existing data | Not repaired. Any pair counted twice before this change stays until someone removes one |
| Not built | A screen for correcting a priced delivery or harvest: remove it and enter it again |

## Removed staff and saved data (8 December 2026)

| Item | State |
|---|---|
| Phone of a removed person | Once it has heard from the server, it no longer opens that company without network. Before, the next offline start showed it again |
| Limit | A phone that has stayed offline since the removal still shows what it saved |
| Left on the phone | The encrypted database file of that company is not erased unless a sync was refused first. No screen opens it |

## Set-up on the website (8 December 2026)

| Item | State |
|---|---|
| A new number on the website | Sets up its company, farm and ponds there. Before, it was told to use the phone app |
| First steps | Until the first crop, the Overview lists: start a crop, invite staff, add dealers and buyers |
| Tried | Website tests; a new test number created a farm with 3 ponds locally. The Telugu words need a native speaker |

## Pilot safety fixes (21 December 2026)

From the [audit](audit-2026-12-21.md):

- `occurredAt` must be a full date and time. Forms such as `20261221` passed the old check and became an invalid date.
- A NUL character in a synced operation is rejected.
- An operation that would fail the same way every time (bad data for the database, or a code fault on those values) is rejected with `server_error` and stays visible on the phone, so it no longer blocks later entries. Lost connections, timeouts and unknown errors are still sent again. Only the choice between the two is unit-tested; no real database fault of this kind was reproduced.
- One number gets at most 20 code guesses in 24 hours, over all its codes; then no new code is sent. Successful sign-ins count too. Someone who knows a number can use this to keep its owner out for a day.
- Removing a member cancels invitations still open to their number.
- The audit log now also keeps farm, pond, product and dealer creation, crop start and stocking, water limits, task plans, and entries that replace another.

## R1a demo requirements

| ID | State | What is missing or different |
|---|---|---|
| ACC-01 | Done | codes are printed to the server console |
| ACC-03 | Done | pond names are created in English |
| ACC-04 | Done | opens in English since 2 December 2026 (owner decision; the source documents say Telugu first); Telugu and Hindi need native review |
| ACC-09 | Done | leaving the demo resets it |
| FRM-01 | Partial | name and place; no map location |
| FRM-02 | Done | |
| FRM-03 | Done | |
| FRM-05 | Partial | no seed size; seed price is entered as an expense |
| FRM-06 | Done | day 0 on the stocking day (open question) |
| FRM-07 | Done | a partial harvest leaves the crop "stocked"; "harvested" is unused |
| FRM-11 | Partial | no pending tasks (tasks are R2); status colour follows water alerts |
| OPS-01 | Partial | no brand field in the app |
| OPS-02 | Done | percentages are proposed, not adviser-confirmed |
| OPS-03 | Done | |
| OPS-05 | Done | |
| OPS-06 | Partial | no photos |
| MNY-01 | Done | |
| MNY-02 | Partial | on the website, by area or equally; not by biomass. The split is fixed when saved, as an ordinary expense for each pond (`data.shared`), and is removed whole. Closed crops take no share |
| MNY-03 | Done | price typed by the owner; survival from recorded deaths until a curve exists |
| HRV-01 | Done | |
| HRV-02 | Done | |
| AI-08 | Met | everything is manual |
| ADM-01 | Done for existing tables | isolation tests in `apps/api/test` |

## R1b pilot requirements built so far

| ID | State | What is missing or different |
|---|---|---|
| INV-01 | Done | products can be renamed on the website, not removed |
| INV-02 | Done | |
| INV-03 | Done | |
| INV-04 | Done | stock reaches a pond as feed, a medicine dose or a direct issue |
| INV-05 | Partial | shown on the website and phone: at or below the lowest amount set for a product (set on the website), or feed for fewer than 5 days at last week's pace. No message is sent |
| INV-07 | Done | a count sets the stock; the difference needs a reason in the forms. A loss is shown at cost but put in no crop's cost. Extra stock has no bill, so its use is flagged as having no cost |
| INV-08 | Done | one store per farm |
| OPS-07 | Done | the product must be in the product list; a banned medicine is warned about, needs a reason in the forms and is audited; only names in English letters are recognised, and the list awaits the technician |
| OPS-08 | Done | the owner can switch the warning off; no reason is asked or audited; harvest also warns after a banned medicine or a lab report with residue, until a later sample is clear; a report's file or photo cannot be attached |
| OPS-09 | Done | feed takes stock only when a feed product is chosen |
| MNY-04 | Done on the website | statement of a dealer, supplier or buyer as PDF by the browser, totals by WhatsApp (WEB-29); the PDF is attached by hand, and the phone app has the account but no statement |
| OPS-04 | Partial | safe ranges per farm, red marking and alerts; stored and acknowledged since 8 December 2026; messages are queued but no provider sends them |
| NTF-01 | Not met | the server evaluates and queues; no push or WhatsApp: needs a Firebase project and a WhatsApp business account |
| NTF-03 | Partial | a reminder on this phone at the farm's time; it reaches only the phone that has the app signed in, not other staff |

**Deliveries without a price (3 December 2026):** someone who may manage stock but not edit money records what arrived; it counts in stock at once. Someone who may edit money adds the price, payment and dealer later, dated as the delivery. Until then, stock used from it has no cost and the crop is flagged cost incomplete; a closed crop keeps its figure until the owner updates it. The price can be added in the phone app or on the website; nothing alerts anyone that a price is waiting beyond the lists shown there.

**Cost rule applied (proposed, not signed off):** a purchase adds stock and, on credit, a dealer debt. It becomes pond cost when the stock is used, first in, first out. Stock used beyond what was bought carries no cost and is flagged. Once a kind of product has been bought into stock, it cannot also be typed in as an expense. Cost is worked out on the phone from the entries; the server stores no stock cost (this differs from the posting design in [money and calculations](../02-staff/money-and-calculations.md)).

## Web dashboard

Role-based dashboard (WEB-01 to WEB-21 in [web dashboard](../02-staff/web-dashboard.md)), working locally: overview or work-to-do first page, today's work, review, ponds and crops set-up (start, stocking, harvest, close), pond, crop and farm comparison, crop page, money, stock, team, four themes with light and dark, English by default with Telugu as an option. Partial against the reports requirements: HRV-04 and RPT-01 are met by the harvest report (WEB-28, 28 December 2026), saved as PDF by the browser; RPT-02 has no PDF layout of its own, RPT-02 lacks lease, partner and labour, RPT-04 lacks branch and team, RPT-05 gives CSV and browser printing, not Excel. Medicine doses, schedules, water limits and removing counted entries are not on the web, and saving there needs a connection.

## Built from later increments

Corrections that keep history (part of OPS-13), review queue for conflicting entries, local database encryption (part of NFR-07).

## Not built

- **Rest of R1b:** push and WhatsApp alerts, reports and PDF or Excel export, teams, branch scope, custom roles, audit screen, billing and support access for the super admin.
- **R2, R3:** as listed in [traceability](traceability.md). On the web: schedules and doses, offline saving, dealer view and billing.
- **Security and operations:** PIN lock, remote logout, sync while the app is closed, photo upload, scheduled off-server backups, deployment, monitoring.
- **Sync limits:** sync runs when the app opens, after a save, on request and, while the app is on screen, by itself. The home screen reads all records of each active crop, which has not been measured at 50 ponds on a 2 GB phone.

## Open decisions that affect built code

Identity source (ADR-008) · DOC on stocking day · survival method and curve · check-tray percentages · sign-off of the stock cost rule (G-17, ADR-016).
