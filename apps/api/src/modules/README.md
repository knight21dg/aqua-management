# Domain modules

Built so far: `identity`, `onboarding`, `farm`, `crop`, `entries`, `inventory`, `finance`, `sync`. Add one folder per context from [the architecture](../../../../docs/01-principal/architecture.md): `identity`, `farm`, `crop`, `entries`, `inventory`, `finance`, `harvest`, `sync`, `alerting`, `reports`, `platform`.

Each: controller, service, repository, DTOs, events, tests. Sync operations are plain functions in `*.ops.ts` files, called by `sync`. Rules are in [the implementation guide](../../../../docs/03-senior/implementation-guide.md).

Routes without an access rule are refused at request time. The lint rule against a raw database client, the startup check and scope checks are **not built yet**.
