# AquaFlow web dashboard

Web dashboard for every role: pages and buttons follow the person's permissions, and farms, ponds, crops, daily work, the store, money and the team can be saved from it. Requirements, comparison rules and design: [web dashboard](../../docs/02-staff/web-dashboard.md).

The dashboard opens in English; Telugu is an option on the sign-in page and the top bar. (The phone app's language is separate.)

## Run locally

1. Start the database and API (see `../api/README.md`).
2. From the repository root: `npm install`, `npm run build`, `npm run dev -w @aquaflow/web`.
3. Open http://localhost:3200. Login codes appear in the API console. "View a sample farm" needs no account and no API.

Settings are in `.env.example`; copy it to `.env.local` to change them. In production set `AQUAFLOW_TRUST_PROXY` here to the number of reverse proxies in front of the website, set `TRUST_PROXY_HOPS=1` on the API, let the website reach the API directly, and close the API port to the public except through its own proxy. Otherwise all web users share one request limit.

## Layout

```text
app/(dash)/      pages: overview, today, review, setup, ponds, crops, farms, money, stock, team
app/login/       sign-in
app/api/         server routes: sign-in, cookies, data snapshot, changes, team
components/      data and view providers, forms and actions, tables, charts
lib/             role access, operations, theme (all colours), words (te, en), formats, server helpers
```

Business figures come from `packages/farm-ts`; pages must not calculate them.

## Tests

`npm test -w @aquaflow/web` checks theme contrast, both languages, the same-origin check, the shared token refresh, the menu of each role and the reading of typed numbers.
