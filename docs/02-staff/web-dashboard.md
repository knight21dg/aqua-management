# Staff view: web dashboard

Status: **built for local use; requirements proposed**. Closes the gap that no requirement describes the web dashboard (G-07). The product owner has not signed these requirements.

## 1. Purpose and boundary

Each person opens a browser and sees what their role has to do. An owner also answers four questions: *How are my ponds today? Which pond or crop is doing worse, and on what measure? Where did the money go? What do I owe?*

The first release only read. Since 3 December 2026, at the user's request, the web also **saves daily work**, using the same sync operations as the phone, so there is still one set of server rules. Since 4 December 2026 farms, ponds and a crop from start to close can also be done on the web; schedules, water limits, medicine doses, expected price and survival stay on the phone. Since the same day an owner changes the company (kinds of business, packs, branches) and Knight21 staff see all companies at `/admin`. Not built: dealer login, billing.

## 2. Requirements

| ID | Requirement | From |
|---|---|---|
| WEB-01 | A member signs in with the mobile code, joins a company they were invited to, or chooses one | ACC-01, ACC-05 |
| WEB-02 | A sample farm can be viewed without an account | ACC-09 |
| WEB-03 | Overview: running ponds, standing biomass, cost so far, expected profit, realised profit, dealer dues, water alerts, missing daily entries | FRM-11, OPS-04, NTF-03 |
| WEB-04 | Running ponds are compared on one chosen measure, with the group median and each pond's difference from it | RPT-04 |
| WEB-05 | Up to three crops are compared side by side against a chosen baseline, with growth by day of culture | RPT-04 |
| WEB-06 | Farms are compared on weighted totals | RPT-04 |
| WEB-07 | Crop page: summary, growth, feed, water against safe ranges, cost break-up, entries | RPT-01 |
| WEB-08 | Money: pond profit and loss, cost break-up, dealer ledger | RPT-02 (part) |
| WEB-09 | Stock: quantity and value by farm, use by pond, expiry list | RPT-03 |
| WEB-10 | Filter by farm; crops also by status and stocking date | RPT-05 |
| WEB-11 | Every table downloads as a spreadsheet file (CSV) and pages print to PDF | RPT-05 (part) |
| WEB-12 | Theme: light, dark or system; four colour themes; remembered on the device | requested |
| WEB-13 | English by default; Telugu as an option, chosen on the sign-in page or the top bar and remembered on the device | changed at the user's request (was Telugu by default) |
| WEB-14 | Figures equal those on the phone for the same entries | architecture driver 1 |
| WEB-15 | The menu, first page and buttons follow the person's role; a page outside the role says so | ACC-06, ORG-08 |
| WEB-16 | Daily entries: feed, water, check tray, deaths, sampling, and the reason for a late task | OPS-10 (part) |
| WEB-17 | A supervisor marks entries checked or refuses them with a reason; held entries are accepted or removed | OPS-13 |
| WEB-18 | Store: add a product, record a delivery or purchase, add a missing price, issue stock to a pond | INV-01 to INV-04 |
| WEB-19 | Money: add an expense, add a dealer, record a payment to a dealer | MNY-01, MNY-04 (part) |
| WEB-20 | Team: see members and open invitations, invite, cancel an invitation, remove a member | ACC-05 (part) |
| WEB-21 | Ponds and crops: add a farm or pond, start a crop, record stocking, record a harvest with its price, close a crop; the owner reopens a closed one | FRM-01 to FRM-03, FRM-05, HRV-01, HRV-02, OPS-08 |

| WEB-22 | Company: kinds of business, packs and branches; only the owner changes them. Pages of a pack that is off leave the menu and say so | blueprint of 4 December 2026 |
| WEB-23 | Knight21 admin: companies, plan, pause and resume, packs on, off and locked; each change asks first | blueprint of 4 December 2026 |
| WEB-24 | Money: harvest sales with their buyer, payments received, what each buyer owes | HRV sales |
| WEB-25 | Money: a bill for the whole farm split over running ponds by area or equally | MNY-02 (part) |
| WEB-26 | Stock: count what is in a store, low stock warnings, days of feed left | INV-05 (part), INV-07 |
| WEB-27 | Medicine safety: what is inside a product, banned medicines warned about, lab reports on a crop, warning before harvest | OPS-07, OPS-08, G-36 |
| WEB-28 | Harvest report of one crop, printed or saved as PDF: an own copy with costs and profit, and a buyer's copy without money, buyer names or notes. Banned medicines, early harvests and lab results stay in both | HRV-04, RPT-01, HRV-08 (part) |
| WEB-29 | Statement of one buyer, dealer or supplier for all time, the financial year, the month or chosen dates: opening balance, each sale or credit purchase, each payment and the balance after it. Printed or saved as PDF; the totals can be sent on WhatsApp from the person's own app. Payment notes stay out. Needs `money.view` | MNY-04 |

### Roles

| Role | First page | Other pages | Can save |
|---|---|---|---|
| Owner | Overview with "Needs you" | all | everything listed above |
| Manager | Work to do | Today's work, Review, Ponds and crops, Stock without values | what a supervisor saves, and farms, ponds, starting, stocking and closing a crop (no harvest: it carries a price) |
| Supervisor | Work to do | Today's work, Review, Stock without values | daily entries, checks, held entries, store |
| Worker, technician | Work to do | Today's work | daily entries |
| Storekeeper | Work to do | Stock without values | products, deliveries without a price, issues |
| Accountant | Overview with "Needs you" | Review, comparisons, Money, Stock | prices, expenses, dealers, payments, held money |

The table is a summary. The rule is the permission list in `apps/web/lib/access.ts`, which only chooses what to show. A crop page and its report are open to anyone who can see the crop; their money parts need `money.view`.

## 3. Architecture

```mermaid
flowchart LR
  B[Browser: React pages] -->|same origin, httpOnly cookies| W[Next.js server routes]
  W -->|Bearer token| A[NestJS API]
  B --> F["@aquaflow/farm (pure functions)"]
  F --> C["@aquaflow/calc (golden vectors)"]
```

| Layer | Owns | Must not |
|---|---|---|
| `apps/web/app` pages and components | layout, charts, words, theme | calculate business figures |
| `packages/farm-ts` | dataset, stock cost, crop summary, alerts, ledger, comparisons, CSV | touch the network or the screen |
| `packages/calc-ts` | formulas | – |
| `apps/web/app/api` | sign-in, cookies, token refresh, snapshot, changes, team | decide permissions (the API does) |

**Data path.** The dashboard reads the same feed as the phone (`GET /sync/pull`) and computes in the browser. A bill entered late corrects the web exactly as it corrects the phone (ADR-016, ADR-017). The cost is a full download on each load; see limits.

**Write path.** A form builds the same operation the phone would, and `/api/ops` forwards at most 10 whitelisted operations to `POST /sync/push`. The answer is applied, held for review, or rejected with a reason, which the form shows. If the server cannot be reached, saving again reuses the same operation id, so nothing is stored twice. There is no offline queue: saving needs a connection.

## 4. Security

| Risk | Control |
|---|---|
| Script steals the session | tokens only in `httpOnly` cookies; no token reaches page code |
| Another site posts using the cookie | `SameSite=Strict`, and every POST must carry this site's `Origin` |
| Two requests rotate one refresh token and revoke the session | one refresh in flight per token, result shared briefly |
| Cached private data | snapshot replies are `no-store` |
| Spreadsheet formula injection | text cells beginning `= + - @`, tab or return are prefixed with `'` |
| Framing and content sniffing | `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` |
| Money shown to someone without permission | the API omits money rows and dealers for them; the pages also hide values |
| A person does more than their role allows | the API authorises every operation and team request; hidden buttons are not the control |
| The web is used to send other kinds of change | `/api/ops` accepts only the operation types the pages use |

## 5. Measures and comparison rules

| Measure | Better | Running crop | Closed crop |
|---|---|---|---|
| Day of culture | – | today − stocking | – |
| Average weight (g) | higher | latest sampling | latest sampling |
| Daily growth (g/day) | higher | last two samplings | same |
| Survival (%) | higher | owner figure, else recorded deaths (estimate) | harvested count / stocked |
| Biomass (kg) | – | estimate | – |
| FCR | lower | feed / (biomass + harvested), estimate | feed / harvested |
| Cost per kg | lower | estimate | final |
| Total cost | – | to date | final |
| Profit | higher | expected if harvested today | final |
| Profit per acre | higher | expected | final |
| Return on cost (%) | higher | – | final |

Rules, each covered by a test:

1. **Estimates and final results are never ranked together.** Running ponds are compared with running ponds. A side-by-side of a running and a closed crop marks the estimate.
2. **Missing is not zero.** A crop without data shows a dash, takes no rank and is left out of the median.
3. **Median, not mean,** is the group's reference, so one bad pond does not move it.
4. **Groups are weighted:** farm FCR is total feed / total weight, not the mean of pond ratios.
5. **Measures that depend on size or age** (biomass, cost, day of culture) are shown but get no best or worst.
6. **Unreliable inputs are flagged:** stock used without a purchase marks cost, and everything derived from it, as too low. Such figures take no rank and are left out of the median.
7. **Growth is compared at the same day of culture,** not the same date.

Known weakness: comparing running ponds of different ages on weight or FCR can mislead. The table shows day of culture beside every figure; a same-age comparison for running ponds is not built.

## 6. Information design

A plain admin console: clarity comes before appearance. Neutral surfaces, hairline borders, one accent; no images, gradients or motion.

**Frame.** The menu is grouped: Monitor (overview), Daily work (today, review), Compare (ponds, crops, farms), Business (money, stock, team), showing only what the role may open. Every page has the same top bar: farm filter, time the figures were loaded, Refresh, the language switch (English, తెలుగు; also on the sign-in page), and "Account and display" (light or dark, theme, print, sign out). The farm filter is not offered on Farms, which compares all farms, or on a crop page. A failed refresh keeps the older figures and says so. At 900 px and below the menu folds behind one button that keeps the group names, and the top bar is one row with the load time under it. A crop page links back to the page it was opened from, which stays marked in the menu.

| Page | Question | Main view, in order |
|---|---|---|
| Overview | What must I do, and how is the business? | needs you (counts and quick actions); needs attention; running crops; finished crops; what is owed; pond list with search and status filter |
| Work to do (roles without money) | What must I do now? | counts of waiting work and the role's actions |
| Today's work | What is due and what was entered? | entries waiting for a check; today's tasks; today's entries |
| Review | Which entries were held? | each with its reason, and accept or remove for those who may decide |
| Team | Who can sign in, and where do they work? | members; open invitations; invite |
| Ponds and crops | Which pond is free, and what must be set up? | each farm with its ponds, their stage, and start or stocking buttons |
| Ponds | Which running pond is behind? | answer in words (best, worst, median), ranked bars, table |
| Crops | Did this crop do better than that one? | answer in words against the baseline, crop picker, side-by-side differences, growth and feed lines |
| Crop | What happened in this pond? | matters waiting; measures grouped as growth, feed and survival, money; charts, water, cost; entries written in words, filtered by type, latest 30 first |
| Farms | Which farm earns more per acre? | answer in words (profit per acre, cost per kg), weighted table, bars |
| Money | Where did the money go, what is owed? | summary figures; cost by category; profit and loss of running and of finished crops, apart; dealers and ledger |
| Stock | What is in the store? | summary figures; stock; expiry; use by pond |

**Needs attention** is one list from `attentionList` in `packages/farm-ts`, most urgent first. Each row gives a priority word, the pond or store, a sentence and a link. Eight rows show until the reader asks for all.

| Priority | Matter |
|---|---|
| Urgent | water value past its critical limit |
| Important | water value outside its range; entry held for review; stocked pond with no entry today; expired purchase |
| Check | purchase expiring within 90 days; closed crop whose stock cost differs from today's bills; stock used without a purchase |

**Pond status** is one word: water danger, watch water, preparing, no entry today, no recent water reading (none today or yesterday), water in range, or no running crop. "Water in range" speaks only of water.

**Words, not marks.**
- Each headline figure has a label, its unit, a line saying what it means, "From N of M" when some are left out, and "Cost incomplete" when so. A figure nobody has entries for shows a dash.
- "Estimate" is explained once in each section of running crops, and written beside the value where running and finished crops stand together. A table that mixes them does not sort its estimated columns.
- A figure keeps one name on every page, and a measure keeps its decimals: FCR, weight and daily growth 2; ₹ per kg 2; percent and kg 1; rupees none.
- Table headings carry the unit; numbers are right-aligned; the name column stays in view when a table scrolls sideways.

Charts: one axis each; one hue for one measure; at most three series, in fixed colour order; tooltip on hover or keyboard focus; a table with the same numbers. Status colours are used only for status and always with a word.

## 7. Theme

All colour is written once, in `lib/theme.ts`, which produces the CSS variables: surfaces and ink by mode, accent by theme. Accents change navigation and buttons only; **chart series and status colours stay fixed** so a colour keeps its meaning. A test checks text contrast (4.5:1) for every accent in both modes. A reseller theme (white-label, later) adds one accent block and a name.

## 8. Testing

| Level | Proves |
|---|---|
| `crop-fixtures.json` run by Dart and TypeScript | WEB-14 |
| farm package unit tests | comparison rules, attention list, pond status, totals, CSV safety, demo data |
| web unit tests | theme contrast, same-origin check, single refresh, both languages complete |
| browser check against a local API | sign-in, pages, themes, phone width |

### Checked on 2 December 2026

Signed in against the local API with the test company made on the phone: closed-crop profit, revenue, cost, survival, return on cost, stock, pond use and dealer balance equalled the phone's figures. A post from another origin was refused, four requests with an expired access token all succeeded, and cookies stopped working after sign-out. Sample farm pages did not scroll sideways at 375 px in Telugu. Not checked: printing, the CSV files opened in a spreadsheet, a screen reader, other browsers, a company with several farms of real data.

### Checked on 3 December 2026, roles and saving

Against a local API with invented data: worker, supervisor, storekeeper, accountant, technician and owner each signed in and saw their own menu. Saved from the web: a late feed, a water reading, a check by the supervisor, accepting a held sampling, removing a held expense, a delivery and an issue to a pond, a price, a dealer payment, an invitation, its cancellation and removing a member. A worker's data contained no money rows or dealers, and the team request was refused. A technician joined from the sign-in page. Today's work did not scroll sideways at 375 px in English and Telugu. Not tried in the browser: the manager role, adding a product, a dealer or an expense, a check tray, deaths or sampling entry, refusing an entry, and the sample farm after these changes.

### Checked on 4 December 2026, ponds and crops

Against a test API and database with invented data, changes in the shapes the web builds: an owner added a farm and ponds, started a crop stocked and one in preparation, recorded stocking, a partial and a final harvest, and closed a crop. The server refused a second crop in a pond, a second stocking, a worker adding a pond or recording a harvest, a manager recording a priced harvest, and a one-farm manager adding a farm or a pond in another farm.

In the browser, on the sample farm with the server's answers imitated in the page (nothing saved): the forms built those changes; the harvest form asked whether it was the last one and stopped inside a withdrawal period until "harvest anyway" was chosen; a manager had no harvest button; a worker saw no menu entry and `/setup` said the page was not part of the role. Ponds and crops, the start form and the harvest form did not scroll sideways at 375 px. Not checked: these forms signed in through the web to a real API.

### Checked on 4 December 2026, packs and admin

Signed in through the web to a local test API with invented data. An owner saw the Company page, switched the shrimp farm off, lost the farm pages from the menu, and `/today` said the part was switched off. A feed shop without a farm opened on Company. A test admin reached `/admin` from the sign-in page and saw the companies. Not tried in the browser: the pause, plan and lock buttons (covered by the database tests), adding a branch or a kind of business, Telugu and phone width on these two pages.

## 9. Limits and next steps

- Not on the web: editing or removing a farm or pond, medicine doses, expected price and survival, editing the pond schedule, changing safe water ranges, removing a counted entry such as a mistaken final harvest.
- A harvest inside a medicine's withdrawal period is warned and needs a second choice, using the same date rule as the phone (`withdrawalEnds`).
- Buttons follow permissions, not the farms or ponds a person is limited to: a one-farm manager sees "Add farm", and the server refuses it with a message.
- Team has no "change role" button; a member is invited again or removed. No invitation message is sent.
- Saving needs a connection.
- The whole history downloads on each load (500 changes a page). Measure at pilot size; add server read models when it exceeds about 2 s.
- One web server instance is assumed for the shared refresh.
- Excel files, server PDFs, branch and team comparison, Hindi and a dealer area are not built.
- The harvest report is made by the browser's own "Save as PDF"; there is no QR code, server PDF or sending by WhatsApp, and it is not in the phone app. Its water limits are those set today, not those of the day of the reading.
- Telugu text needs native review.
