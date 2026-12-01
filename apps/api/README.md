# AquaFlow API

## Run locally

From the repository root: `npm install`, `npm run db:up`, `npm run db:migrate`.
Then copy `.env.example` to `.env` here, generate the two secrets, and run `npm run dev -w @aquaflow/api`.
Login codes are printed to the server console. **No SMS provider is connected, so the server does not start in production.**

## Endpoints (`/api/v1`)

| Method and path | Access | Body | Result |
|---|---|---|---|
| `GET /health` | public | | `{status}` |
| `POST /auth/otp/send` | public | `mobile` | 202 |
| `POST /auth/otp/verify` | public | `mobile`, `code`, `deviceId` | `accessToken`, `refreshToken`, `user`, `companies` |
| `POST /auth/refresh` | public | `refreshToken`, `tenantId?` | new tokens |
| `GET /me` | signed in | | `user`, `companies` |
| `POST /tenants` (header `Idempotency-Key: <uuid>`) | signed in | `companyName`, `farmName`, `species?`, `language?`, `ponds[{name?, areaM2}]` | 201 with `tenantId`, company `accessToken`; 200 on repeat |
| `POST /auth/tenants/switch` | signed in | `tenantId` | company `accessToken` |
| `POST /auth/logout` | signed in | | 204 |
| `GET /farms` | owner | | farms with ponds |
| `POST /sync/push` | owner | `ops[{opId, type, data}]`, up to 100 | result per operation |
| `GET /sync/pull?cursor=` | owner | | `changes`, `cursor`, `more` |

## Sync operations

`farm.create`, `pond.create`, `crop.start`, `crop.stock`, `crop.close`, `record.create`, `record.void`, `record.accept`, `money.create`, `money.void`, `money.accept`, `product.create`, `dealer.create`, `settings.save` (a farm's water limits and reminder time). Stock arrives as a `receipt` record with its price; `issue` and `treatment` records use it. Payloads are defined by the DTO classes in each module. Each operation runs in its own transaction and is applied once per `opId`. Writes of one company run one at a time.

Errors are `{ code, message: { te, en }, fields }`.

## Access rules

Every route declares `@Public()`, `@SignedIn()` or `@RequirePermission()`; a route with none is refused when called. Session and membership are checked in the database on each request.

## Known limits

- A lost reply to `/auth/refresh` signs the user out, because reusing a token revokes the session. Decide before the pilot whether weak networks need a short grace window.
- Sign-in attempts are limited per code (5) and codes per number (5 an hour). There is no daily cap, and someone else can use up a number's hourly allowance.
- Not built: audit log, trial and plan state, member invites, roles other than owner, member scopes, cleanup of old codes and sessions, pagination, OpenAPI.
- Sign-up creates no crop; the chosen species is stored on the farm.
- A repeated operation id returns the first answer even if the payload changed.
- Telugu error messages need a native speaker's review.
