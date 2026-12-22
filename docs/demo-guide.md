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
| 9000000005 | Supervisor | Ponds, entries, corrections, stock, tasks; no money |
| 9000000006 | Technician | Ponds and entries; no money |
| 9000000007 | Storekeeper | Ponds and stock; no money |

Partner and dealer sign-ins shown in the design screens are not built yet.

## How to explain it

> "Shrimp farmers track feed, water and money in notebooks, and find problems late. In AquaFlow, the worker records each pond on the phone. The owner sees alerts the same day, knows the cost while the crop is running, and sees the profit at harvest."

1. **Sign in** with a mobile number and code.
2. **Set up** the company, farm and ponds. This screen appears once, to a number with no company yet.
3. **Add the team** by mobile number. Each role sees only what it is allowed to.
4. **Start a crop** in a pond.
5. **Daily work:** feed, water readings, deaths and sampling, mostly from the worker's phone. The phone works offline and sends later.
6. **Watch:** the owner sees what needs attention, such as low oxygen.
7. **Money and stock:** purchases, feed used, expenses and dealer payments.
8. **Harvest:** the crop's cost, FCR (feed used per kg of shrimp) and profit.

The set-up screen asks for:

| Box | What it is for |
|---|---|
| Company or owner name | The business that owns the data. Each company sees only its own. |
| Kinds of business | What you do. Only the shrimp farm screens are ready; the others are planned. |
| Farm name | The site where the ponds are. |
| Species | Vannamei or black tiger. |
| Number of ponds, size unit, size | Creates the ponds. The size is used for per-acre figures. |

## Five-minute walk-through

1. Sign in as the owner. **Overview** shows one urgent alert: low oxygen in Pond 2.
2. Press **I have seen this** (do this last if you will show the alert again).
3. **Ponds and crops**: three running crops and one finished crop with its profit.
4. **Money**: cost by category, profit per pond, what is owed to the feed dealer.
5. **Stock**: feed in store and what each pond used.
6. **Team**: seven people with different roles. Sign in as the worker to show that money is hidden.
7. Switch the language to **తెలుగు**.
8. On the phone: add a feed entry, then press Refresh on the website to show it arriving.

## The Android app

The installable file for a phone is `%USERPROFILE%\aquaflow-demo\AquaFlow-small.apk` (use `AquaFlow-small-oldphone.apk` if the phone is 32-bit). It is a test build and connects to this computer at `192.168.1.9`. To build it again: `flutter build apk --profile --split-per-abi --dart-define=API_URL=http://192.168.1.9:3100/api/v1`.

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
