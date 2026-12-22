# Pilot setup plan (8 December 2026)

Goal (from the [delivery plan](delivery-plan.md)): 2 farms use AquaFlow daily for 2 weeks.

Today it cannot be installed for them. The server refuses to start outside development because no SMS sender exists, there is no production configuration or backup, and the Android release is signed with a test key.

## Decisions needed

| # | Question | Recommendation |
|---|---|---|
| 1 | Sign-in: AquaFlow's own code, or Knight21 Flow (ADR-008, open) | Keep the own code for the pilot. SMS sits behind one interface, so the provider can change later |
| 2 | SMS: does Knight21 already have a DLT registration and a provider | If yes, reuse them. If no, register now and use MSG91 or similar |
| 3 | Server: is the "existing VPS" of ADR-012 available | Use it if it is in India with at least 4 GB; else rent one |
| 4 | Web address | A subdomain of a domain you already own |
| 5 | Water alerts by SMS during the pilot | Register the template now, send later. Alerts show in the app only when someone opens it and it syncs; tell the farms this |

## Your tasks (start first, they have waiting time)

1. SMS (DLT) registration: business, sender name, then the sign-in and alert message templates. Published estimates run from a few days to about two weeks.
2. Give the server and the web address.
3. Choose the 2 farms and a person on each who will report problems.
4. Get an adviser to check the water limits and feed values. They are not checked yet.
5. Ask a lawyer about the privacy notice and account deletion (gap G-41). Most duties under India's DPDP Rules start on 13 May 2027.

## Build tasks

| # | Work | Needs from you | Done when |
|---|---|---|---|
| 1 | Merge the open work into `main` | Open the pull request | CI passes on `main` |
| 2 | Production setup: API and website images, Compose file, HTTPS proxy, own database passwords, closed API port | Nothing to build; server to install | A clean machine runs it from the instructions |
| 3 | Backups off the server, and a restore script (ADR-012: lose at most 15 min, back within 4 h) | A storage account | One restore done and timed |
| 4 | Safety fixes before real data: lock a number after many wrong codes, audit water-limit changes, cancel open invitations when a person is removed | Nothing | Tests pass |
| 5 | SMS sender for sign-in codes | Provider key (put on the server, not in chat or git), approved template | A real phone receives a code |
| 6 | Android release: own signing key, server address, version number | Keep a second copy of the key; confirm the app ID `com.knight21.aquaflow` | APK installs on a real low-cost phone and syncs |
| 7 | Error reports and an uptime check outside the server (ADR-011) | An account | A forced error and a stopped server both notify someone |
| 8 | Privacy page and a way to ask for deletion (by hand is enough for the pilot) | Approved text | Linked from website and app |

Tasks 2, 3, 4 and 6 can start now.

For 2 farms, send the APK directly; no Play Store listing is needed. If Play is used later, a personal developer account must first run a closed test with 12 testers for 14 days; an organisation account is reported to be exempt.

## Backup and restore

Both need `MIGRATION_DATABASE_URL` (the owner, a superuser) and PostgreSQL's programs on the path, or `PG_BIN` naming their folder.

```
node scripts/ops/backup.mjs                                  # BACKUP_DIR, BACKUP_KEEP_DAYS (14)
node scripts/ops/restore.mjs <file.dump> aquaflow_restored   # always into a new database
```

Run the backup on a schedule and copy its folder off the server. The files hold every company's data. The application role must exist before a restore.

## Signing key for Android

Create the key once, keep a second copy, and never commit it:

```
keytool -genkeypair -v -keystore upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload
```

Put `upload.jks` in `apps/mobile/android/`, and beside it `key.properties` with `storeFile=upload.jks`, `storePassword`, `keyAlias=upload` and `keyPassword`. A release build also needs `--dart-define=API_URL=https://…/api/v1`.

## Before handing it to a farm

- Sign in, add ponds, invite a worker, record a day without network, then sync.
- Restore last night's backup.
- Telugu screens read by a Telugu speaker.

## Rough cost

Taken from third-party price pages on 8 December 2026. Check each provider before paying.

| Item | Estimate |
|---|---|
| Server, if the existing one cannot be used | about ₹600 to ₹1,200 a month |
| SMS | about ₹0.15 to ₹0.25 a message plus GST; providers may sell a minimum pack |
| DLT registration | sources disagree: free to about ₹5,900 |
| Backup storage, domain | not checked |

Sources: [DLT guide](https://www.messagecentral.com/blog/a-complete-guide-on-dlt-registration), [DLT steps](https://quickauth.in/blog/dlt-registration-guide-india), [SMS prices](https://www.messagecentral.com/en-in/blog/sms-otp-pricing-india), [VPS price index](https://comparehost.in/india-vps-price-index/), [Play testing rule](https://www.testerscommunity.com/blog/google-play-closed-testing-requirements-2026), [DPDP timeline](https://www.complydp.com/articles/dpdp-rules-2025-phased-enforcement-timeline).

## Left out of the pilot

Partners, lease, labour, billing, the dealer view, and loading the website's history in parts (needed before a farm has years of data).
