# Staff view: offline sync

DEV §8 calls this the most important part. This design keeps its six rules and closes G-14, 15, 23, 24, 25 and 31.

## Flow

```mermaid
sequenceDiagram
  participant UI
  participant DB as Local DB
  participant S as Sync client
  participant API
  UI->>DB: write fact + outbox op (one transaction)
  DB-->>UI: shown as "saved on phone"
  S->>API: POST /sync/push (ordered ops)
  API-->>S: per op: applied / duplicate / needs_review / rejected
  S->>DB: mark results
  S->>API: GET /sync/pull?cursor
  API-->>S: changes, next cursor, scope_version
  S->>DB: apply, advance cursor (one transaction)
```

## As built

The envelope is `{opId, type, data}` with types such as `crop.start`, `record.create` and `money.create`; the server answers `applied`, `needs_review` or `rejected` with a reason. Not yet built: device sequence numbers, base versions, schema versions, clock offset, scope versions, quarantine and photo upload. The text below is the full design.

## Operation envelope

```json
{
  "opId": "uuidv7",
  "deviceSeq": 1042,
  "entity": "feed_entry",
  "entityId": "uuidv7",
  "type": "create | revise | void | patch",
  "baseVersion": 3,
  "occurredAt": "2026-11-27T06:30:00+05:30",
  "schemaVersion": 4,
  "data": {}
}
```

## Server rules

1. Each op runs in its own transaction. `applied_ops(tenant_id, op_id)` is unique; a repeat returns the stored result.
2. Ops from one device apply in `deviceSeq` order. A dependent op (entry for a crop created offline) waits for its parent; if the parent is rejected, children go to review.
3. Permission and scope are checked **at apply time**.
4. Nothing is silently dropped. `rejected` and `needs_review` stay visible on the phone and to the supervisor with a plain-language reason in Telugu.

## Conflict handling

| Case | Handling |
|---|---|
| Same fact twice (two phones, same meal) | Natural key below; second goes to review, excluded from totals until resolved |
| Correction | New revision with `supersedes_id` |
| Two corrections of one row | Second goes to review |
| Master record edit | Per-field last-applied-wins; losing value kept in audit |
| Second active crop on a pond | Rejected by unique index; user is offered to attach entries to the existing crop |
| Entry for a closed crop | Review; owner may accept as a post-close adjustment |
| Stock goes negative | Accepted and flagged |
| Delete vs edit | Void wins; edit goes to review |

| Entry | Natural key |
|---|---|
| Feed, check tray | crop, local date, meal number |
| Water | crop, local date, session (morning/evening/other time) |
| Sampling | crop, local date |
| Attendance | person, date, shift |
| Mortality, treatment | none; warn on near-identical entry within 2 hours |

## Pull

- `change_log(tenant_id, seq, entity, entity_id, farm_id, pond_id, is_financial)`.
- `seq` comes from a per-tenant counter row updated inside the writing transaction, so sequence order equals commit order. This serialises writes per tenant, which is acceptable at the expected rate; load-test it.
- The server filters by scope and money permission.
- Each membership has a `scope_version`. On change the server answers `resync_required`; the app pushes its outbox, drops local data it may no longer hold, and downloads a snapshot.
- First sync is a paged snapshot, limited to active crops plus a history window (proposed 120 days).

## Time

Store `occurred_at` (device), `received_at` (server) and the measured device clock offset. Order by server sequence. Flag entries more than 10 minutes in the future. Business dates are local dates in the farm's time zone.

## Devices, versions, sign-out

- Server accepts the two previous schema versions. A forced update must still let the old outbox upload.
- Normal sign-out warns if the outbox is not empty.
- Revoked member or lost phone: pushes are stored in quarantine for owner review; the app wipes on next contact.
- Photos upload separately and resumably; the record syncs first.

## Required tests

- Same batch sent three times creates one set of records.
- Two phones, three days in airplane mode, same farm: no loss, no duplicate totals.
- Randomised interleaving of push, pull, crash and retry converges to one state.
- Process killed during write and during pull-apply.
- Scope narrowed and widened between syncs.
- Wrong device clock, forward and back.
- Money tables absent from the database file of a worker login.

## Held as probable repeats, and closing

| Case | Outcome |
|---|---|
| A purchase with the same farm, date, product and quantity as a counted one, unless both batch numbers differ | held (`duplicate_purchase`); accepting counts both |
| An expense (same crop, category) or dealer payment (same dealer) with the same date and amount | held (`duplicate_money`) |
| A farm's first purchase of feed, medicine-type products or diesel | that category's typed expenses on the farm's running crops are held (`bought_into_stock`); closed crops are untouched |
| Removing a final harvest | opens the crop again, unless the pond has a newer crop (`pond_has_newer_crop`) |
| `crop.reopen`, by the owner | opens a closed crop as it stood (stocked, or in preparation), keeps its entries including a final harvest, and works its stock cost out live until it closes again. Refused with `crop_not_closed` or `pond_has_newer_crop` |
| A crop closes | the server saves the stock cost of its uses; later bills do not change it until the owner sends `crop.recost`, or accepts a held entry of that crop |

