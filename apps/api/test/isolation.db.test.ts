import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import { PrismaClient } from '@prisma/client';
import { withTenant } from '../src/shared/tenancy';

// Connects as the restricted application role. Running this as the owner would prove nothing.
const prisma = new PrismaClient({
  datasourceUrl: process.env.DATABASE_URL ?? 'postgresql://aqua_app:local_app_only@127.0.0.1:5440/aquaflow',
});

const a = { tenant: randomUUID(), farm: randomUUID(), pond: randomUUID() };
const b = { tenant: randomUUID(), farm: randomUUID(), pond: randomUUID() };

describe('tenant isolation', () => {
  before(async () => {
    for (const t of [a, b]) {
      await withTenant(prisma, t.tenant, async (tx) => {
        await tx.tenant.create({ data: { id: t.tenant, name: 'test' } });
        await tx.farm.create({ data: { id: t.farm, tenantId: t.tenant, name: 'farm' } });
        await tx.pond.create({ data: { id: t.pond, tenantId: t.tenant, farmId: t.farm, name: 'Pond 1', areaM2: 4000 } });
      });
    }
  });

  after(() => prisma.$disconnect());

  test('application role cannot bypass row-level security', async () => {
    const [role] = await prisma.$queryRaw<{ rolsuper: boolean; rolbypassrls: boolean }[]>`
      SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user`;
    assert.deepEqual(role, { rolsuper: false, rolbypassrls: false });
  });

  test('no tenant set means no rows', async () => {
    assert.equal(await prisma.farm.count(), 0);
    assert.equal(await prisma.tenant.count(), 0);
  });

  test('a tenant sees only its own rows', async () => {
    const farms = await withTenant(prisma, a.tenant, (tx) => tx.farm.findMany());
    assert.deepEqual(farms.map((f) => f.id), [a.farm]);
  });

  test('cannot read another tenant row by id', async () => {
    assert.equal(await withTenant(prisma, a.tenant, (tx) => tx.pond.findUnique({ where: { id: b.pond } })), null);
  });

  test('cannot update another tenant row', async () => {
    const result = await withTenant(prisma, a.tenant, (tx) =>
      tx.farm.updateMany({ where: { id: b.farm }, data: { name: 'taken' } }),
    );
    assert.equal(result.count, 0);
  });

  test('cannot insert a row for another tenant', async () => {
    await assert.rejects(
      withTenant(prisma, a.tenant, (tx) => tx.farm.create({ data: { tenantId: b.tenant, name: 'x' } })),
      /row-level security/,
    );
  });

  test('cannot point a row at another tenant parent', async () => {
    await assert.rejects(
      withTenant(prisma, a.tenant, (tx) =>
        tx.pond.create({ data: { tenantId: a.tenant, farmId: b.farm, name: 'x', areaM2: 1 } }),
      ),
      /Foreign key constraint/,
    );
  });

  test('tenant setting does not leak to the next transaction', async () => {
    await withTenant(prisma, a.tenant, (tx) => tx.farm.count());
    assert.equal(await prisma.farm.count(), 0);
  });

  test('delete is not granted', async () => {
    await assert.rejects(
      withTenant(prisma, a.tenant, (tx) => tx.pond.delete({ where: { id: a.pond } })),
      /permission denied/,
    );
  });

  test('only one active crop per pond', async () => {
    const create = () =>
      withTenant(prisma, a.tenant, (tx) =>
        tx.crop.create({ data: { tenantId: a.tenant, pondId: a.pond, startDate: new Date('2026-11-01') } }),
      );
    const first = await create();
    await assert.rejects(create(), /Unique constraint/);
    await withTenant(prisma, a.tenant, (tx) => tx.crop.update({ where: { id: first.id }, data: { status: 'closed' } }));
    await create();
  });
});
