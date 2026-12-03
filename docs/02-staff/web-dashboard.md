# Staff view: owner web dashboard

Status: **built for local use; requirements proposed**. Closes the gap that no requirement describes the web dashboard (G-07). The product owner has not signed these requirements.

## 1. Purpose and boundary

An owner opens a browser and answers four questions: *How are my ponds today? Which pond or crop is doing worse, and on what measure? Where did the money go? What do I owe?*

The first release **reads only**. All entry stays on the phone, so there is one write path to keep correct. Not in this release: data entry, dealer login, super admin, billing.

## 2. Requirements

| ID | Requirement | From |
|---|---|---|
| WEB-01 | Owner signs in with the mobile code and chooses a company | ACC-01 |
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
| `apps/web/app/api` | sign-in, cookies, token refresh, one snapshot request | decide permissions (the API does) |

**Data path.** The dashboard reads the same feed as the phone (`GET /sync/pull`) and computes in the browser. It needs no new API, and a bill entered late corrects the web exactly as it corrects the phone (ADR-016, ADR-017). The cost is a full download on each load; see limits.

## 4. Security

| Risk | Control |
|---|---|
| Script steals the session | tokens only in `httpOnly` cookies; no token reaches page code |
| Another site posts using the cookie | `SameSite=Strict`, and every POST must carry this site's `Origin` |
| Two requests rotate one refresh token and revoke the session | one refresh in flight per token, result shared briefly |
| Cached private data | snapshot replies are `no-store` |
| Spreadsheet formula injection | text cells beginning `= + - @`, tab or return are prefixed with `'` |
| Framing and content sniffing | `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` |
| Money shown to someone without permission | the API omits money for them; today only owners exist |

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

**Frame.** The menu is grouped: Monitor (overview), Compare (ponds, crops, farms), Business (money, stock). Every page has the same top bar: farm filter, time the figures were loaded, Refresh, the language switch (English, తెలుగు; also on the sign-in page), and "Account and display" (light or dark, theme, print, sign out). The farm filter is not offered on Farms, which compares all farms, or on a crop page. A failed refresh keeps the older figures and says so. At 900 px and below the menu folds behind one button that keeps the group names, and the top bar is one row with the load time under it. A crop page links back to the page it was opened from, which stays marked in the menu.

| Page | Question | Main view, in order |
|---|---|---|
| Overview | What must I do, and how is the business? | needs attention; running crops; finished crops; what is owed; pond list with search and status filter |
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
| Important | water value outside its range; entry held for review (decided in the phone app); stocked pond with no entry today; expired purchase |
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

## 9. Limits and next steps

- The whole history downloads on each load (500 changes a page). Measure at pilot size; add server read models when it exceeds about 2 s.
- One web server instance is assumed for the shared refresh.
- Excel files, server PDFs, branch and team comparison, Hindi, and dealer and admin areas are not built.
- Telugu text needs native review.
