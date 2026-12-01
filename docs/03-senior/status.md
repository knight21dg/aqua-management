# Implementation status

As of 1 December 2026. Local development only: nothing is deployed, no SMS provider is connected, and CI has never run.

## R1a demo requirements

| ID | State | What is missing or different |
|---|---|---|
| ACC-01 | Done | codes are printed to the server console |
| ACC-03 | Done | pond names are created in English |
| ACC-04 | Done | Telugu and Hindi need native review |
| ACC-09 | Done | leaving the demo resets it |
| FRM-01 | Partial | name and place; no map location |
| FRM-02 | Done | |
| FRM-03 | Done | |
| FRM-05 | Partial | no seed size; seed price is entered as an expense |
| FRM-06 | Done | day 0 on the stocking day (open question) |
| FRM-07 | Done | a partial harvest leaves the crop "stocked"; "harvested" is unused |
| FRM-11 | Partial | no pending tasks (tasks are R2) |
| OPS-01 | Partial | no brand field in the app |
| OPS-02 | Done | percentages are proposed, not adviser-confirmed |
| OPS-03 | Partial | the app takes oxygen, pH, temperature, salinity; the rest only the API accepts |
| OPS-05 | Done | |
| OPS-06 | Partial | no photos |
| MNY-01 | Done | |
| MNY-03 | Done | price typed by the owner; survival from recorded deaths until a curve exists |
| HRV-01 | Done | |
| HRV-02 | Done | |
| AI-08 | Met | everything is manual |
| ADM-01 | Done for existing tables | isolation tests in `apps/api/test` |

## Built from later increments

Corrections that keep history (part of OPS-13), review queue for conflicting entries, local database encryption (part of NFR-07).

## Not built

- **R1b:** inventory, purchases, dealer ledger, medicines, water limits and alerts, reminders, reports and PDF or Excel export, teams, roles other than owner, scopes, audit screen, super admin.
- **R2, R3:** as listed in [traceability](traceability.md). The web app is a placeholder.
- **Security and operations:** PIN lock, remote logout, background sync, photo upload, backups, deployment, monitoring.
- **Sync limits:** sync runs when the app opens, after a save and on request; no scope changes, because only owners exist. The home screen reads all records of each active crop, which has not been measured at 50 ponds on a 2 GB phone.

## Open decisions that affect built code

Identity source (ADR-008) · DOC on stocking day · survival method and curve · check-tray percentages · cost posting once inventory exists (G-17).
