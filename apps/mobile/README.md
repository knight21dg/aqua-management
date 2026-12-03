# AquaFlow mobile app

Android. English by default; Telugu and Hindi as choices. All text comes from `lib/l10n/*.arb`; the Telugu and Hindi strings need a native speaker's review.

## What works

Sign in, set up a farm, add farms and ponds, start and stock a crop, daily entry (feed, check tray, water, mortality), sampling, harvest, expenses, expected price, survival estimate, crop figures and final results, entries held for review, products, purchases, stock by farm, medicine doses, the dealer ledger, water limits per farm with alerts, a daily entry reminder, and a demo farm that needs no account.

Everything is written to an encrypted database on the phone first and sent when the network allows. See [status](../../docs/03-senior/status.md) for what is missing.

## Run against a local API

Start the API (see `apps/api/README.md`), then on an Android emulator:

```sh
flutter run
```

On a real phone connected by USB, forward the port and point the app at it:

```sh
adb reverse tcp:3100 tcp:3100
flutter run --dart-define=API_URL=http://127.0.0.1:3100/api/v1
```

Plain HTTP works only in debug builds. A release build needs `--dart-define=API_URL=https://...`.

The first build downloads the encrypted SQLite library.

## Tests

`flutter test` uses a fake server and in-memory databases. `test/live_api_test.dart` runs the session and sync code of two phones against a running API; its header shows how to enable it.

## Layout

```text
lib/
  core/              API client, local database, secure storage, language
  features/
    auth/            session state, sign-in and company screens
    onboarding/      company and pond set-up
    farm/
      data/          repository (writes + outbox), sync engine, demo data
      domain/        crop figures, using packages/calc-dart
      ui/
  l10n/
```

## Rules

Screens read only the local database. Every change goes through `FarmRepository`, which writes the data and queues the operation in one transaction. Signing out keeps the database so unsent entries are not lost.

The app id `com.knight21.aquaflow` is provisional until the product name is confirmed; it cannot change after the first Play Store release.
