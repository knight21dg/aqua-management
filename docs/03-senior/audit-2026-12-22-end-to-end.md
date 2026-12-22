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
| 1 | The website cannot set water limits or the daily schedule | An office user cannot control alerts or tasks | Medium |
| 2 | The website cannot record a medicine dose or a survival estimate, or recalculate a closed crop's stock cost | Office work needs a phone | Small |
| 3 | A member's role or ponds cannot be changed on either screen (the API can) | Remove and invite again | Small |
| 4 | Farms, ponds and products cannot be renamed or corrected | A typing mistake is permanent | Medium, needs new operations |
| 5 | ~~Neither screen shows who made an entry~~ Done 22 December: both show the role and last four digits of the number, or the name if one is set | Nothing sets names yet | Done |
| 6 | The audit log has an API and no screen | The owner cannot review changes | Small |
| 7 | The expense form offers Feed and Medicine even when they are bought into stock | The save is refused with a reason | Small |

The production blockers in [the 21 December audit](audit-2026-12-21.md) are unchanged: SMS sign-in, a server, alert delivery.

## Suggested order

Then 1, 3, 4, 2, 6 and 7.

## Demonstration data added by this check

Pond 1: 1 kg feed, dissolved oxygen 3.5, a ₹4,321 repairs expense noted `AuditPumpRepair`. Pond 3: dissolved oxygen 3.8, pH 8.1. A backup from before these is in `%USERPROFILE%\aquaflow-demo\backups`.
