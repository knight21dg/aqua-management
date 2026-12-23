# Staff view: alerts and operations

AI and device designs were removed from scope (ADR-014). Voice-call escalation (NTF-02) stays in R3.

## As built

Alerts are worked out on the phone from the latest reading of each value (today or yesterday) against the farm's limits; a newer reading within range clears them. Nothing is stored, acknowledged, escalated or sent. The reminder is a local notification, set again after each change; it can arrive a few minutes late, and some phones stop it when they restrict the app. The server stores the limits but does not judge readings yet. Everything below is the full design.

## Alerts

`entry or event → rule → alert (open) → deliver step 1 → wait → next step → acknowledged → resolved`

- One open alert per pond, rule and condition; repeats update it.
- Each step sends once; delivery status stored. Escalation timers live in a durable queue and are rebuilt from the database after restart.
- Quiet hours apply to all but critical.
- Offline manual reading: the phone shows red and speaks the alert immediately; server alerts follow on sync, marked with reading time. Do not phone anyone about a reading older than a set age (proposed 60 minutes).
- Latency target (proposed wording for NFR-11): 95% of critical alerts handed to the push provider within 60 s of **server receipt**. Handset delivery depends on network and battery settings; measure it separately.
- Default limits from DEV §6, to be confirmed: DO ≥ 4.0 mg/L (warning below 4.0 for 10 min, critical below 3.0 at once), pH 7.5–8.5 with daily swing under 0.5, temperature 26–32 °C, transparency 30–45 cm. Total ammonia and nitrite start at a highest of 1 mg/L (Tamil Nadu Agricultural University's shrimp pond table, written for black tiger; confirm for vannamei). Salinity and alkalinity are unset, and the website says so.
- Deaths (website only): 0.5% of the pond a day is important, 1% is urgent; a count covers the days since the last one, up to three. No source sets these; an aqua technician is to confirm them. They are worked out on screen, so nobody is messaged.

## Operations

- Environments: development, staging, production. No manual production edits.
- Pipeline: type check, lint, tests, golden vectors, tenant isolation, build → staging on merge → tagged production release with rollback.
- Recovery: WAL archive off-site, nightly base backup, monthly restore with a written time; RPO 15 min, RTO 4 h (proposed).
- Dashboards: API error rate and p95, sync failures and review queue, queue age, alert latency, disk, backup age, message spend per tenant.
- Pages go to on-call by a channel independent of the monitored server.
- Runbooks: restore, WhatsApp or OTP provider down, bad release, corrupted costing (re-run ledger).
