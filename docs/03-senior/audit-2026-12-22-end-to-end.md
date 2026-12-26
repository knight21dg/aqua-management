# End-to-end check, 22 December 2026

## What was run

| Check | Result |
|---|---|
| All 26 operations through the API, on a throwaway database | All work. Six unexpected results were errors in the check script and were confirmed correct |
| Seven roles: what each receives and may not do | No money reached a role without `money.view`; a worker saw only the assigned pond |
| Second company against the first | Nothing seen, nothing changed |
| Phone without network, then reconnected | Two entries held, then sent by themselves |
| Phone entries on the website | Alerts, tasks, stock, cost and profit agreed |
| Website entry on the phone | Arrived on returning to the app |

Not run: a real phone, Telugu screens, many users at once, large histories, every website form by hand.

## Gaps

| # | Gap | Effect | Size |
|---|---|---|---|
| 1 | ~~The website cannot set water limits or the daily schedule~~ | Done 22 December: "Alerts and schedule" page | Done |
| 2 | ~~No medicine dose, survival estimate or stock cost update on the website~~ | Done 22 December: buttons on the crop page | Done |
| 3 | ~~A member's role or ponds cannot be changed~~ | Done 22 December on the website (Team); not on the phone | Done |
| 4 | ~~Farms, ponds and products cannot be renamed~~ | Done 22 December on the website; not on the phone | Done |
| 5 | ~~Neither screen shows who made an entry, and nothing sets names~~ | Done 22 December; a person sets their name on the website's Company page | Done |
| 6 | ~~The audit log has no screen~~ | Done 22 December: "Change history" page | Done |
| 7 | ~~Feed and Medicine expenses are offered when bought into stock~~ | Done 22 December: the form says so before sending | Done |
| 8 | ~~A saved entry, expense or payment cannot be corrected on the website~~ | Done 22 December: Correct and Remove beside each. A priced delivery, a harvest, a dose or a survival figure is removed and entered again | Done |
| 9 | ~~No expected price on the website, so no expected profit~~ | Done 22 December: Money and the crop page | Done |
| 10 | ~~Heavy deaths raise nothing~~ | Done 22 December on the website; not on the phone, and no message is sent | Done |
| 11 | ~~Ammonia and nitrite have no starting limit~~ | Done 22 December, phone and website; salinity and alkalinity are shown as not set | Done |
| 12 | ~~Website entries can only be dated today~~ | Done 22 December | Done |
| 13 | ~~What buyers owe is not tracked~~ | Done 23 December on the website; the phone shows the balance but cannot record a payment | Done |
| 14 | ~~A farm bill has to be typed pond by pond~~ | Done 23 December on the website; the phone counts each share | Done |
| 15 | ~~No warning when stock runs low, and no stock count~~ | Done 23 December on the website and phone; low stock is shown on screen only, no message is sent | Done |
| 16 | ~~Nothing warns about banned medicines, and lab reports have no place~~ | Done 26 December on the website and phone; the technician must approve the list; report files cannot be attached | Done |

A phone keeps an old name beside old entries until it next fetches them in full.

The production blockers in [the 21 December audit](audit-2026-12-21.md) are unchanged: SMS sign-in, a server, alert delivery.

## Demonstration data added by this check

Pond 1: 1 kg feed, dissolved oxygen 3.5, a ₹4,321 repairs expense noted `AuditPumpRepair`. Pond 3: dissolved oxygen 3.8, pH 8.1. A backup from before these is in `%USERPROFILE%\aquaflow-demo\backups`.
