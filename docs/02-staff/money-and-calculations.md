# Staff view: money, stock and calculations

Items marked **(proposed)** are not in the source documents and need sign-off.

## 1. One cost ledger (proposed, closes G-17)

| Event | Stock | Payable / receivable | Crop cost |
|---|---|---|---|
| Purchase on credit | + batch | + dealer payable | none |
| Purchase for cash | + batch | none (cash paid) | none |
| Stock issue / feed / treatment | − FIFO batches | none | + at batch cost |
| Dealer payment | none | − payable | none |
| Direct expense (diesel not stocked, repair, other) | none | optional | + |
| Payroll | none | + labour payable | + allocated |
| Lease accrual | none | + landowner due | + prorated |
| Stock count shortage | − | none | farm overhead |
| Harvest | none | + buyer receivable | revenue |

- Stock-managed categories cannot also be entered as manual expense; the form redirects to purchase or issue.
- Ledger entries are immutable. Corrections post a reversal and a new entry.
- Late offline issues trigger re-costing of affected batches as reversal plus repost.
- A nightly job checks: stock = sum of movements; payable = sum of ledger; crop cost = sum of cost entries.

## 2. Allocation (proposed)

- Farm cost splits by **area** or **biomass** (owner chooses). The basis values are stored with the allocation and never silently recalculated.
- Round with largest remainder so shares sum exactly to the paise.
- Biomass basis uses the latest sampling on or before the cost date; ponds without one fall back to area.
- Lease is prorated by day. Fallow days go to farm overhead; the owner may attach them to the next crop.
- Unallocated overhead is shown in farm P&L, never hidden.

## 3. Formulas (DEV §7, with clarifications)

| Metric | Formula | Clarification |
|---|---|---|
| DOC | local today − stocking date | Day 0 or day 1: adviser decides **(open)** |
| Density | PL stocked / area m² | |
| ABW g | sample weight g / sample count | count > 0 |
| Count per kg | 1000 / ABW | |
| ADG g/day | (ABW − previous ABW) / days | Hidden until two data points; stocking PL weight may serve as the first **(proposed)** |
| Estimated survival | species curve by DOC, corrected by mortality, owner override wins | Correction method **(open)**; show which source is in use |
| Live count | stocked × survival − partial harvest count | never below zero |
| Biomass kg | live × ABW / 1000 | "no sampling yet" instead of zero |
| Daily feed kg | biomass × rate for ABW | round to a practical step |
| Harvested count | weight kg × count per kg | |
| FCR final | feed kg / harvested kg | mid-crop start includes opening feed; transfers subtract incoming weight **(proposed)** |
| FCR running | feed kg / (biomass + harvested kg) | |
| Final survival % | harvested count / stocked × 100 | |
| Cost per kg, final | total cost / harvested kg | |
| Cost per kg, running | cost so far / (**harvested kg + biomass**) | **changes DEV**, see G-19 |
| Revenue | weight × price − deductions | |
| Profit | revenue − total cost | |
| Profit per acre | profit / (m² / 4046.86) | |
| ROI % | profit / cost × 100 | |
| Expected profit **(proposed)** | realised revenue + biomass × price at current count × (1 − deduction %) − cost so far | Label: "if harvested today, excludes future cost" |
| Price between board points **(proposed)** | linear between neighbouring counts; clamp outside range | show price date |
| Harvest simulator day *n* **(proposed)** | projected biomass × price at projected count − (cost so far + projected feed and daily cost) | state growth assumption on screen |

Partner share: base is crop profit; whether dealer interest and unallocated overhead are deducted first is **(open)**.

## 4. Numeric rules

Integers for paise and grams. Percentages as basis points. Round only at defined points (half up), once, and identically in Dart and TypeScript. Division by zero returns "not available" with a reason.

## 5. Explainability

Each calculation returns `{ value, unit, inputs[], formulaId, formulaVersion, asOf, estimated }`. This powers "tap to see the numbers" (MNY-13). Build the return shape in R1 even though the screen is P2.

Closed crops store a snapshot with the formula version, so later formula changes do not rewrite history.

## 6. Golden vectors

`packages/calc-spec/golden-vectors.json` holds sample crops with expected results, including: partial harvests, no sampling yet, mid-crop start, nursery transfer, split cost with remainder, late stock issue. Both implementations must pass all of them. The domain adviser and an accountant check the expected values by hand.
