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
| `GET /me/devices`, `DELETE /me/devices/:id` | signed in | | own signed-in devices; 204 |
| `GET /farms` | farm.view | | farms with ponds, inside the member's scope |
| `GET /roles`, `GET /members` | staff.manage | | roles; members and open invitations |
| `PATCH /members/:id`, `DELETE /members/:id` | staff.manage | `role`, `scopes[{kind, targetId?}]` | 204 |
| `POST /invites`, `DELETE /invites/:id` | staff.manage | `mobile`, `role`, `scopes` | invitation, open 7 days |
| `POST /me/invites/:id/accept` | signed in, invited number | | `tenantId` |
| `GET /audit` | audit.view | | last 200 changes to money, members and held entries |
| `POST /sync/push` | farm.view, then per operation | `ops[{opId, type, data}]`, up to 100 | result per operation |
| `GET /sync/pull?cursor=` | farm.view | | `access`, `changes` the member may see, `cursor`, `more` |

## Sync operations

`farm.create`, `pond.create`, `crop.start`, `crop.stock`, `crop.close`, `crop.recost`, `crop.reopen`, `record.create`, `record.void`, `record.accept`, `money.create`, `money.price`, `money.void`, `money.accept`, `product.create`, `dealer.create`, `plan.save`, `plan.remove`, `record.verify`, `record.reject`, `settings.save` (a farm's water limits and reminder time), `visit.plan`, `visit.done`, `visit.extend`, `visit.close` (pond visits). Stock arrives as a `receipt` record, with its price or without; `money.price` (`id`, `recordId`, `totalPaise`, `payment`, `dealerId`) prices a delivery once. `issue` and `treatment` records use it. Payloads are defined by the DTO classes in each module. Each operation runs in its own transaction and is applied once per `opId`. Writes of one company run one at a time.

Errors are `{ code, message: { te, en }, fields }`.

## Access rules

Every route declares `@Public()`, `@SignedIn()` or `@RequirePermission()`; a route with none is refused when called. Session and membership are checked in the database on each request.

## Known limits

- A used refresh token can be sent again for 60 seconds while its replacement is unused (a lost reply). A phone that retries later than that is signed out; unsent entries are kept.
- Sign-in attempts are limited per code (5) and codes per number (5 an hour). There is no daily cap, and someone else can use up a number's hourly allowance.
- Not built: trial and plan state, custom roles, branch and team scopes, cleanup of old codes and sessions, pagination, OpenAPI.
- Sign-up creates no crop; the chosen species is stored on the farm.
- A repeated operation id returns the first answer even if the payload changed.
- Telugu error messages need a native speaker's review.
