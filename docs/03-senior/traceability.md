# Requirement traceability

Generated from the PRD text: all 122 functional requirements; 103 are in scope and the AI and IoT ones are deferred. "Increment" is the **proposed** re-baseline, not the PRD release. Gap IDs refer to the [gap register](../00-analysis/gap-register.md).

## Summary

| Increment | Count | PRD priority mix |
|---|---|---|
| R1a | 21 | P1: 21 |
| R1b | 36 | P1: 35, P2: 1 |
| R2 | 36 | P2: 36 |
| R3 | 10 | P3: 10 |
| Deferred | 19 | P1: 1, P2: 5, P3: 13 |

RPT-02 sits in R1b for its P&L, cost and dealer parts; lease, partner and labour parts follow in R2 (G-05).

## Matrix

| ID | PRD | Increment | Module | Requirement | Gaps |
|---|---|---|---|---|---|
| ACC-01 | P1 | R1a | identity, onboarding | User signs up and logs in with mobile number and OTP |  |
| ACC-02 | P1 | R1b | identity, onboarding | User sets a 4-digit PIN to open the app when there is no network |  |
| ACC-03 | P1 | R1a | identity, onboarding | Sign-up wizard asks farm name, number of ponds, pond sizes, species and language, and creates the ponds automatically |  |
| ACC-04 | P1 | R1a | identity, onboarding | App language can be Telugu (default), English or Hindi, changed any time |  |
| ACC-05 | P1 | R1b | identity, onboarding | Owner invites staff by mobile number with a role, team and scope; invite goes on WhatsApp |  |
| ACC-06 | P1 | R1b | identity, onboarding | One user can belong to more than one company or farm with a different role in each |  |
| ACC-07 | P1 | R1b | identity, onboarding | A crop already running can be entered with opening figures (stocking date, count, feed and cost so far) |  |
| ACC-08 | P2 | R2 | import | Ponds, products, opening stock, dealers and workers can be imported from an Excel template with a check step before saving |  |
| ACC-09 | P1 | R1a | demo | Demo mode loads a sample farm with 6 ponds and reports, and can be reset |  |
| ACC-10 | P2 | R2 | app help | First-time tips, short Telugu help videos and a setup checklist are shown |  |
| ACC-11 | P2 | R2 | identity, onboarding | Owner can log out a lost phone remotely | G-31 |
| FRM-01 | P1 | R1a | farm, crop | Owner adds farms with name, place and map location |  |
| FRM-02 | P1 | R1a | farm, crop | Owner adds ponds with area (acres, cents or m2), depth, pond type and aerator count |  |
| FRM-03 | P1 | R1a | farm, crop | A crop is started on a pond with species and start date; only one crop can be active on a pond | G-25 |
| FRM-04 | P2 | R2 | farm, crop | Pond preparation steps (drying, liming, water filling) are recorded with dates and cost |  |
| FRM-05 | P1 | R1a | farm, crop | Stocking is recorded with hatchery, seed count, seed size, price and date |  |
| FRM-06 | P1 | R1a | farm, crop | Day of culture (DOC) is shown everywhere, counted from the stocking date |  |
| FRM-07 | P1 | R1a | farm, crop | Crop status moves through preparation, stocked, harvested and closed; a closed crop cannot be edited | G-25 |
| FRM-08 | P2 | R2 | farm, crop | Seed test report (PCR) photo and result are stored with the stocking |  |
| FRM-09 | P2 | R2 | farm, crop | Nursery ponds are supported: juveniles are transferred to grow-out ponds with count, weight and cost carried over | G-27 |
| FRM-10 | P3 | R3 | farm, crop | Fish crops (rohu, catla, pangasius, mixed species) are supported with fish-specific fields | G-27 |
| FRM-11 | P1 | R1a | farm, crop | Home screen shows every pond as a card with DOC, average weight, last oxygen reading, status colour and pending tasks |  |
| FRM-12 | P2 | R2 | farm, crop | Equipment (aerators, motors, generators, pumps) is listed per pond with service due and breakdown records |  |
| OPS-01 | P1 | R1a | entries | Feed is entered per meal (4 to 6 meals a day) with brand and quantity; the last value is pre-filled | G-14 |
| OPS-02 | P1 | R1a | entries | Check-tray result (empty, some left, much left) is recorded and the next meal quantity is suggested from it |  |
| OPS-03 | P1 | R1a | entries | Water readings are entered: oxygen, pH (morning and evening), temperature, salinity, ammonia, nitrite, alkalinity, transparency, colour |  |
| OPS-04 | P1 | R1b | entries, alerting | Each water value has a safe range per farm; a value outside the range shows red and raises an alert | G-37 |
| OPS-05 | P1 | R1a | entries | Sampling is entered (number of shrimp and total weight); the app shows average weight, count per kg, daily growth and total biomass |  |
| OPS-06 | P1 | R1a | entries | Mortality is entered with count, symptoms and photos |  |
| OPS-07 | P1 | R1b | entries | Medicines, minerals and probiotics are entered with dose, reason and withdrawal period |  |
| OPS-08 | P2 | R1b | entries | The app warns if a harvest date falls inside a medicine's withdrawal period | G-36 |
| OPS-09 | P1 | R1b | inventory | Feed, medicine and mineral entries reduce stock automatically | G-17 G-18 |
| OPS-10 | P2 | R2 | tasks | Daily tasks are created from a schedule by day of culture (for example sampling every 7 days) and can be ticked off |  |
| OPS-11 | P2 | R2 | entries | Water exchange and pumping hours are recorded per pond |  |
| OPS-12 | P3 | R3 | entries | Biosecurity checklist and visitor log are recorded per day |  |
| OPS-13 | P1 | R1b | entries | A supervisor can correct an entry; the old value and who changed it are kept | G-15 |
| OPS-14 | P2 | R2 | org | Outgoing shift writes a handover note per pond; incoming shift acknowledges it |  |
| OPS-15 | P1 | R1b | entries | Growth, feed and oxygen charts are shown per pond |  |
| INV-01 | P1 | R1b | inventory | Products are listed by type: feed, medicine, mineral, probiotic, chemical, diesel, other |  |
| INV-02 | P1 | R1b | inventory | Purchases are recorded with dealer, quantity, price, batch number, expiry date and cash or credit |  |
| INV-03 | P1 | R1b | inventory | A credit purchase adds to that dealer's ledger automatically | G-17 G-29 |
| INV-04 | P1 | R1b | inventory | Stock is issued to a pond; the cost goes to that pond's crop | G-17 |
| INV-05 | P2 | R2 | inventory | Low-stock and near-expiry alerts are raised |  |
| INV-06 | P2 | R2 | inventory | Stock can be kept per branch or store, and transferred between them |  |
| INV-07 | P2 | R2 | inventory | Physical stock count can be entered; the difference is saved as an adjustment with a reason |  |
| INV-08 | P1 | R1b | inventory | Stock summary shows quantity and value per product and per store | G-18 |
| INV-09 | P3 | R3 | inventory | Purchase bill photo can be attached; AI can read the bill and fill the entry |  |
| MNY-01 | P1 | R1a | finance | Expenses are entered by category: seed, feed, medicine, power, diesel, labour, lease, repairs, other | G-17 |
| MNY-02 | P1 | R1b | finance | An expense can belong to one pond, or to the whole farm and be split across ponds by area or by biomass | G-21 |
| MNY-03 | P1 | R1a | finance | Each pond shows cost so far, cost per kg and expected profit on any day of the crop | G-06 G-19 |
| MNY-04 | P1 | R1b | finance | Dealer credit ledger (khata) shows purchases, payments and balance per dealer, with a statement PDF to share on WhatsApp |  |
| MNY-05 | P3 | R3 | finance | Interest on dealer credit can be set and calculated |  |
| MNY-06 | P2 | R2 | finance | A dealer can log in and see the same ledger for farmers linked to them | G-29 |
| MNY-07 | P2 | R2 | finance | Lease (kaulu) is recorded per pond or farm with amount, due dates and payments; the cost is added to the crop | G-21 |
| MNY-08 | P2 | R2 | finance | Partners are recorded with share percent and capital put in; a share statement is produced per crop |  |
| MNY-09 | P2 | R2 | finance | Labour is recorded with attendance, salary, advances and crop-end bonus; the cost goes to ponds |  |
| MNY-10 | P2 | R2 | finance | Electricity meter readings, generator diesel and aerator running hours are recorded per pond |  |
| MNY-11 | P1 | R1b | finance | Profit and loss is shown per crop, per pond, per farm and per branch |  |
| MNY-12 | P1 | R1b | finance | Money screens are hidden from any user who does not have the money permission | G-16 |
| MNY-13 | P2 | R2 | finance | Any calculated figure can be tapped to see the numbers behind it |  |
| HRV-01 | P1 | R1a | harvest | Harvest is recorded with date, weight, count per kg, buyer, price per kg and deductions |  |
| HRV-02 | P1 | R1a | harvest | Partial harvests are allowed; the final harvest closes the crop |  |
| HRV-03 | P1 | R1b | harvest | Payments received from the buyer are recorded; pending amount is shown per buyer |  |
| HRV-04 | P1 | R1b | harvest | Final crop report shows survival, FCR, cost per kg, total cost, revenue and profit, as PDF |  |
| HRV-05 | P2 | R2 | harvest, platform | Daily shrimp price by count (30, 40, 50 to 100) is shown per region, entered by the super admin | G-06 |
| HRV-06 | P2 | R2 | harvest | Harvest simulator shows expected revenue and profit if harvested today or after 7, 14 or 21 days |  |
| HRV-07 | P3 | R3 | harvest | Quotes from several buyers can be recorded and compared on net price |  |
| HRV-08 | P3 | R3 | harvest | Traceability report per harvest (seed source, feed, medicines, water history) is produced as PDF with a QR code |  |
| HRV-09 | P2 | R2 | files | Lab and certificate documents (licence, lab reports, lease papers) are stored with expiry reminders |  |
| ORG-01 | P1 | R1b | identity, org | Structure is company, then branch, then farm, then pond | G-04 |
| ORG-02 | P1 | R1b | identity, org | Teams are created under a team lead and attached to one or more farms (for example day shift, night shift) |  |
| ORG-03 | P1 | R1b | identity, org | Each user gets a scope: whole company, selected branches, selected farms or selected ponds | G-24 |
| ORG-04 | P1 | R1b | identity, org | A team lead sees only own team's entries, tasks, attendance and alerts |  |
| ORG-05 | P2 | R2 | identity, org | A branch manager sees all farms, stock, expenses and profit of own branch only |  |
| ORG-06 | P2 | R2 | identity, org | Roles and permissions can be edited by the owner; new roles need no new app version |  |
| ORG-07 | P1 | R1b | identity, org | Viewing money is a separate permission from the role name | G-16 |
| ORG-08 | P1 | R1b | identity, org | Pond workers get a simple mode with only entry screens |  |
| ORG-09 | P2 | R2 | identity, org | A technician can work for many client companies from one login | G-28 |
| ORG-10 | P1 | R1b | identity, org | All access rules are checked on the server, not only by hiding buttons | G-16 |
| ORG-11 | P1 | R1b | identity, org | Every change to money, deletion and permission is kept in an audit log the owner can read |  |
| NTF-01 | P1 | R1b | alerting | Alerts are sent by app notification; important ones also by WhatsApp | G-35 |
| NTF-02 | P3 | R3 | alerting | Critical alerts (low oxygen, device offline) escalate to a voice call, first to the supervisor and then to the owner | G-35 |
| NTF-03 | P1 | R1b | alerting | Reminder if a pond's daily entry is not made by a set time |  |
| NTF-04 | P2 | R2 | alerting | Alert on feed intake drop or high mortality |  |
| NTF-05 | P2 | R2 | alerting | Alerts for low stock, expiry, dealer payment due, lease due and task overdue |  |
| NTF-06 | P2 | R2 | alerting | Daily WhatsApp summary to the owner: feed used, mortality, alerts, cost so far |  |
| NTF-07 | P3 | R3 | alerting | Weather warnings (heavy rain, cyclone, temperature drop) with the actions to take |  |
| NTF-08 | P2 | R2 | alerting | Owner can choose who gets which alert and set quiet hours (critical alerts ignore quiet hours) |  |
| RPT-01 | P1 | R1b | reports | Crop reports: summary, growth, feed and FCR, water history, mortality, treatments |  |
| RPT-02 | P1 | R1b | reports | Money reports: pond profit and loss, cost break-up, dealer ledger, lease, partner share, labour | G-05 |
| RPT-03 | P2 | R2 | reports | Stock reports: summary and value, consumption by pond, expiry list |  |
| RPT-04 | P2 | R2 | reports | Comparison reports: this crop against past crops; branch, farm and team performance |  |
| RPT-05 | P1 | R1b | reports | Every report can be filtered by branch, farm, pond, crop and dates, and exported as PDF and Excel |  |
| AI-01 | P2 | Deferred | ai | User speaks an entry in Telugu ("pond 3, morning feed 25 kilos"); the app fills the form and waits for confirmation | G-39 |
| AI-02 | P2 | Deferred | ai | User asks a question in Telugu or English and gets an answer from own farm's data | G-40 |
| AI-03 | P3 | Deferred | ai | User takes a photo of shrimp; the app shows the likely condition with a confidence level and a "call technician" button |  |
| AI-04 | P2 | Deferred | ai | The app suggests feed per meal from biomass, day of culture, water readings and check-tray history |  |
| AI-05 | P3 | Deferred | ai | The app predicts average weight for the coming weeks and the best harvest window |  |
| AI-06 | P3 | Deferred | ai | The app gives each pond a risk score from water trend, feed intake and mortality |  |
| AI-07 | P2 | Deferred | ai | Every disease or medicine suggestion shows "Screening only. Confirm with a technician or lab test." |  |
| AI-08 | P1 | Deferred | app core | If AI is not available or there is no network, every screen still works with manual entry |  |
| AI-09 | P2 | Deferred | ai | AI use is counted per company for plan limits and billing |  |
| IOT-01 | P3 | Deferred | devices | Water sensors send oxygen, pH, temperature and salinity every 5 to 15 minutes and the readings appear on the pond |  |
| IOT-02 | P3 | Deferred | devices | Aerator and power monitors show on or off state, running hours and units consumed |  |
| IOT-03 | P3 | Deferred | devices | Owner can switch aerators on or off from the app and set a schedule | G-34 |
| IOT-04 | P3 | Deferred | devices | Rule: when oxygen falls below a set value, chosen aerators start automatically; the owner can override | G-34 |
| IOT-05 | P3 | Deferred | devices | Auto feeders report feed dispensed and accept a daily feed plan |  |
| IOT-06 | P3 | Deferred | devices | Generator monitors report running hours and fuel level |  |
| IOT-07 | P3 | Deferred | devices | A device that stops sending data for 20 minutes raises an alert |  |
| IOT-08 | P3 | Deferred | devices | Devices store readings while offline and send them later with the original time |  |
| IOT-09 | P3 | Deferred | devices | Super admin registers devices and assigns them to a company; the owner assigns them to ponds |  |
| IOT-10 | P3 | Deferred | devices | Every remote command is logged with who sent it and whether the device confirmed |  |
| ADM-01 | P1 | R1a | platform | Each company's data is fully separate from every other company's |  |
| ADM-02 | P1 | R1b | platform | Super admin sees all companies with plan, usage and last activity |  |
| ADM-03 | P2 | R2 | platform | Plans (Free, Standard, Pro, IoT add-on, Dealer / consultant) switch modules on and off without a new app version | G-32 |
| ADM-04 | P2 | R2 | platform | Account moves through trial, active, grace, read- only and closed; a running crop is never locked mid-crop |  |
| ADM-05 | P2 | R2 | platform | Billing can be per pond, per acre or per crop; payment by UPI and Razorpay; cash collected by field staff can be entered |  |
| ADM-06 | P2 | R2 | platform | GST invoice is issued to the company for each payment |  |
| ADM-07 | P1 | R1b | platform | Super admin maintains masters: species, feeding tables, survival curves, regions, daily price board | G-06 |
| ADM-08 | P2 | R2 | platform | Support login into a company's account needs consent and is logged; the owner can see the log |  |
| ADM-09 | P3 | R3 | platform | Resellers (dealers, consultants) see only their own companies, commission and renewals due |  |
| ADM-10 | P3 | R3 | platform | White-label: logo, colours, app name and domain can be set per reseller |  |

## Non-functional requirements

| ID | Target | Verification | Gate from |
|---|---|---|---|
| NFR-01 | Works offline | Sync test suite | R1a |
| NFR-02 | Home < 2 s, 2 GB Android 9, 50 ponds | Device performance fixture | R1b |
| NFR-03 | Pond entry < 60 s | Timed field test | R1a |
| NFR-04 | APK < 40 MB | CI size check | R1a |
| NFR-05 | Telugu, English, Hindi from language files | Lint for literals; native review | R1b |
| NFR-06 | Usable after 10-minute demo | 5-farmer field test | R1b |
| NFR-07 | OTP, PIN, encryption, HTTPS | Security tests | R1b |
| NFR-08 | Export and deletion | Export and deletion runbook test | R2 (before paid launch) |
| NFR-09 | Daily backup, monthly restore | Restore drill log | R1a |
| NFR-10 | 99.5% availability | Uptime monitor | R1b |
| NFR-11 | Critical alert < 60 s | Latency probe (see G-33) | R1b, manual readings |
| NFR-12 | 1,000 tenants, 20,000 ponds (500 devices deferred) | Load test | R2 |
