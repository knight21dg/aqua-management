# AquaFlow demonstration guide

This is a demonstration on one computer with made-up data. It is **not** a production release: sign-in uses a test code, no SMS is sent, and there is no server or backup. See the [audit](03-senior/audit-2026-12-21.md) for what is missing.

## Start

Double-click `scripts\demo\start-demo.cmd`. It starts the database, the API and the website, then opens <http://localhost:3200>. Keep the two black windows open. Close them when you finish.

## Sign in

The code is **123456** for every number.

| Number | Role | Sees |
|---|---|---|
| 9000000001 | Owner | Everything |
| 9000000002 | Manager | Ponds, crops, entries, stock; no money |
| 9000000003 | Pond worker | Today's entries for the farm; no money |
| 9000000004 | Accountant | Money and prices |

## Five-minute walk-through

1. Sign in as the owner. **Overview** shows one urgent alert: low oxygen in Pond 2.
2. Press **I have seen this** (do this last if you will show the alert again).
3. **Ponds and crops**: three running crops and one finished crop with its profit.
4. **Money**: cost by category, profit per pond, what is owed to the feed dealer.
5. **Stock**: feed in store and what each pond used.
6. **Team**: four people with different roles. Sign in as the worker to show that money is hidden.
7. Switch the language to **తెలుగు**.
8. On the phone: add a feed entry, then press Refresh on the website to show it arriving.

## The Android app

The installable file is `%USERPROFILE%\aquaflow-demo\AquaFlow-demo.apk`. It is a test build and connects to this computer at `192.168.1.9`.

- The phone and the computer must be on the same Wi-Fi.
- Windows may block the phone. When Windows asks about Node.js, allow access. If it never asks and the phone cannot connect, add an inbound rule for port 3100 in Windows Defender Firewall.
- If the computer's address changes, the app must be built again.
- No phone, or the Wi-Fi does not cooperate? The app is installed on this computer's Android emulator (`Pixel_7_Pro_API_36`). Start it from Android Studio's Device Manager while the demonstration is running.
- Without any connection, **Try the demo farm** still works on the phone.

While the demonstration runs on a shared Wi-Fi, anyone on it can open this data with the test code. Use a network you trust and close the windows afterwards.

## Set up again from nothing

Needed only if the folder `%USERPROFILE%\aquaflow-demo` is deleted: create the database with the roles in `infra\postgres\init.sql`, run `npm run db:migrate` and `npm run build`, start the API, then run `node scripts\demo\seed.mjs`. The dates in the sample data are counted back from the day it is loaded.

## If asked "when can farmers use it?"

Not yet. First needed: SMS registration, a server with backups, a release signing key, automatic sync and alert delivery, then a two-week trial on two farms. The audit estimates 5 to 7 engineer-weeks.
