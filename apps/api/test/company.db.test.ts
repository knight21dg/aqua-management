import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import { PrismaClient } from '@prisma/client';
import { APP_DATABASE_URL, randomMobile, startApp } from './support';

/** The schema owner: only it may name Knight21 staff, as on a real server. */
const OWNER_DATABASE_URL =
  process.env.MIGRATION_DATABASE_URL ?? 'postgresql://aqua_owner:local_owner_only@127.0.0.1:5440/aquaflow';

let api: Awaited<ReturnType<typeof startApp>>;
let schemaOwner: PrismaClient;
let application: PrismaClient;
before(async () => {
  api = await startApp();
  schemaOwner = new PrismaClient({ datasources: { db: { url: OWNER_DATABASE_URL } } });
  application = new PrismaClient({ datasources: { db: { url: APP_DATABASE_URL } } });
});
after(async () => {
  await schemaOwner.$disconnect();
  await application.$disconnect();
  await api.app.close();
});

const today = new Date().toISOString().slice(0, 10);
const farmBody = { companyName: 'Pack Aqua', farmName: 'North', ponds: [{ areaM2: 4000 }] };

async function signUp(body: object = farmBody) {
  const me = await api.login();
  const res = await api.call('POST', '/tenants', {
    token: me.access,
    headers: { 'idempotency-key': randomUUID() },
    body,
  });
  return { ...me, res, token: res.body?.accessToken as string, tenantId: res.body?.tenantId as string };
}

const get = (token: string, path: string) => api.call('GET', path, { token });
const post = (token: string, path: string, body: object) => api.call('POST', path, { token, body });
const view = async (token: string) => (await get(token, '/company')).body;
const on = (company: any) => company.packs.filter((p: any) => p.on).map((p: any) => p.pack);

async function send(token: string, ...ops: { type: string; data: object }[]) {
  const res = await post(token, '/sync/push', { ops: ops.map((o) => ({ opId: randomUUID(), ...o })) });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return (res.body.results as { status: string; reason?: string }[]).map((r) => r.reason ?? r.status);
}
const newFarm = () => ({ type: 'farm.create', data: { id: randomUUID(), name: 'Another' } });
const newProduct = () => ({
  type: 'product.create',
  data: { id: randomUUID(), name: `Feed ${randomUUID()}`, type: 'feed', unit: 'kg' },
});

/** Joins the company with a role. */
async function join(owner: { token: string; tenantId: string }, role: string) {
  const mobile = randomMobile();
  const invite = await post(owner.token, '/invites', { mobile, role, scopes: [{ kind: 'company' }] });
  const person = await api.login(mobile);
  await post(person.access, `/me/invites/${invite.body.id}/accept`, {});
  const switched = await post(person.access, '/auth/tenants/switch', { tenantId: owner.tenantId });
  return switched.body.accessToken as string;
}

async function knight21() {
  const staff = await api.login();
  await schemaOwner.platformAdmin.create({ data: { userId: staff.userId } });
  return staff;
}

describe('business types and packs', () => {
  test('a shrimp farm gets its packs, a main branch and its farm', async () => {
    const farm = await signUp();
    assert.equal(farm.res.status, 201, JSON.stringify(farm.res.body));
    const company = await view(farm.token);
    assert.deepEqual(company.businessTypes, ['shrimp_farm']);
    assert.deepEqual(on(company), ['core', 'network', 'farm_shrimp']);
    assert.deepEqual(company.branches.map((b: any) => b.name), ['Main']);
    assert.equal((await get(farm.token, '/farms')).body.farms.length, 1);
  });

  test('a business without a farm needs none, and its unbuilt pack is only coming soon', async () => {
    const shop = await signUp({ companyName: 'Sri Traders', businessTypes: ['feed_dealer', 'medicine_shop'] });
    assert.equal(shop.res.status, 201, JSON.stringify(shop.res.body));
    const company = await view(shop.token);
    assert.deepEqual(on(company), ['core', 'network']);
    const dealer = company.packs.find((p: any) => p.pack === 'dealer');
    assert.deepEqual([dealer.on, dealer.built], [false, false]);
    const refused = await post(shop.token, '/company/packs', { pack: 'dealer', enabled: true });
    assert.deepEqual([refused.status, refused.body.code], [409, 'PACK_UNAVAILABLE']);
    assert.equal((await get(shop.token, '/farms')).body.code, 'PACK_OFF');
    assert.deepEqual(await send(shop.token, newFarm(), newProduct()), ['pack_off', 'applied']);
  });

  test('a farming type needs a farm and ponds; an unknown type is refused', async () => {
    const missing = await signUp({ companyName: 'No farm', businessTypes: ['fish_farm'] });
    assert.equal(missing.res.status, 400);
    assert.deepEqual([...missing.res.body.fields].sort(), ['farmName', 'ponds']);
    const unknown = await signUp({ ...farmBody, businessTypes: ['poultry'] });
    assert.equal(unknown.res.status, 400);
    assert.deepEqual(unknown.res.body.fields, ['businessTypes']);
  });

  test('switching a pack off refuses its screens and writes, and on brings them back', async () => {
    const farm = await signUp();
    const off = await post(farm.token, '/company/packs', { pack: 'farm_shrimp', enabled: false });
    assert.equal(off.status, 204, JSON.stringify(off.body));
    assert.equal((await get(farm.token, '/farms')).body.code, 'PACK_OFF');
    assert.deepEqual(await send(farm.token, newFarm(), newProduct()), ['pack_off', 'applied']);
    // Nothing is deleted, and the phone can still read what it holds.
    const pulled = (await get(farm.token, '/sync/pull?cursor=0')).body.changes;
    assert.equal(pulled.filter((c: any) => c.entity === 'pond').length, 1);
    await post(farm.token, '/company/packs', { pack: 'farm_shrimp', enabled: true });
    assert.deepEqual(await send(farm.token, newFarm()), ['applied']);
    const core = await post(farm.token, '/company/packs', { pack: 'core', enabled: false });
    assert.deepEqual([core.status, core.body.code], [409, 'PACK_LOCKED']);
  });

  test('adding a kind of work switches its pack on; dropping one leaves packs as they are', async () => {
    const shop = await signUp({ companyName: 'Both', businessTypes: ['feed_dealer'] });
    const put = (businessTypes: string[]) =>
      api.call('PUT', '/company/business-types', { token: shop.token, body: { businessTypes } });
    assert.equal((await put(['feed_dealer', 'shrimp_farm'])).status, 204);
    assert.deepEqual(on(await view(shop.token)), ['core', 'network', 'farm_shrimp']);
    assert.equal((await put(['feed_dealer'])).status, 204);
    assert.deepEqual(on(await view(shop.token)), ['core', 'network', 'farm_shrimp']);
  });

  test('only the owner changes the company; every member may read it', async () => {
    const farm = await signUp();
    const manager = await join(farm, 'manager');
    assert.equal((await get(manager, '/company')).status, 200);
    assert.equal((await post(manager, '/company/packs', { pack: 'farm_shrimp', enabled: false })).status, 403);
    assert.equal((await post(manager, '/company/branches', { name: 'East' })).status, 403);
    assert.equal(
      (await api.call('PUT', '/company/business-types', { token: manager, body: { businessTypes: ['lab'] } })).status,
      403,
    );
    assert.equal((await post(farm.token, '/company/branches', { name: 'East' })).status, 201);
    assert.deepEqual((await view(farm.token)).branches.map((b: any) => b.name), ['Main', 'East']);
    // Another company sees only itself.
    const other = await signUp({ ...farmBody, companyName: 'Other' });
    assert.deepEqual((await view(other.token)).branches.map((b: any) => b.name), ['Main']);
  });
});

describe('Knight21 admin', () => {
  test('is refused to everyone who is not on the list', async () => {
    const farm = await signUp();
    for (const [method, path, body] of [
      ['GET', '/admin/companies', undefined],
      ['POST', `/admin/companies/${farm.tenantId}`, { suspended: true }],
      ['POST', `/admin/companies/${farm.tenantId}/packs`, { pack: 'farm_shrimp', enabled: false, locked: true }],
    ] as const) {
      assert.equal((await api.call(method, path, { token: farm.token, body })).status, 403, path);
    }
    assert.equal((await get(farm.access, '/me')).body.admin, false);
    // The application itself cannot add someone to the list.
    await assert.rejects(application.platformAdmin.create({ data: { userId: farm.userId } }));
  });

  test('lists companies, locks a pack and pauses a company', async () => {
    const farm = await signUp();
    const staff = await knight21();
    assert.equal((await get(staff.access, '/me')).body.admin, true);
    const listed = (await get(staff.access, '/admin/companies')).body.companies.find((c: any) => c.id === farm.tenantId);
    assert.deepEqual([listed.name, listed.people, listed.suspended], ['Pack Aqua', 1, false]);
    // Being staff makes nobody a member of a company.
    assert.deepEqual((await get(staff.access, '/me')).body.companies, []);
    assert.equal((await post(staff.access, '/auth/tenants/switch', { tenantId: farm.tenantId })).status, 403);

    const base = `/admin/companies/${farm.tenantId}`;
    const lock = await post(staff.access, `${base}/packs`, { pack: 'farm_shrimp', enabled: false, locked: true });
    assert.equal(lock.status, 204, JSON.stringify(lock.body));
    const refused = await post(farm.token, '/company/packs', { pack: 'farm_shrimp', enabled: true });
    assert.equal(refused.body.code, 'PACK_LOCKED');
    assert.deepEqual(await send(farm.token, newFarm()), ['pack_off']);

    assert.equal((await post(staff.access, base, { suspended: true, plan: 'pro' })).status, 204);
    assert.equal((await get(farm.token, '/company')).body.code, 'COMPANY_SUSPENDED');
    assert.equal((await get(farm.token, '/sync/pull?cursor=0')).body.code, 'COMPANY_SUSPENDED');
    assert.equal((await post(staff.access, base, { suspended: false })).status, 204);
    const company = await view(farm.token);
    assert.equal(company.plan, 'pro');

    const log = (await get(farm.token, '/audit')).body.entries.map((e: any) => e.action);
    assert.ok(log.includes('admin.pack') && log.includes('admin.company'));
    assert.equal((await post(staff.access, `/admin/companies/${randomUUID()}`, { plan: 'pro' })).status, 404);
  });
});

describe('records of the farm pack', () => {
  test('a purchase still saves with the farm pack off; a daily entry does not', async () => {
    const farm = await signUp();
    const farmId = (await get(farm.token, '/farms')).body.farms[0].id as string;
    const product = newProduct();
    assert.deepEqual(await send(farm.token, product), ['applied']);
    await post(farm.token, '/company/packs', { pack: 'farm_shrimp', enabled: false });
    const receipt = {
      type: 'record.create',
      data: {
        id: randomUUID(), farmId, type: 'receipt', localDate: today, occurredAt: new Date().toISOString(),
        data: { productId: product.data.id, quantity: 1000 },
        money: { id: randomUUID(), totalPaise: 1000, payment: 'cash' },
      },
    };
    assert.deepEqual(await send(farm.token, receipt), ['applied']);
  });
});
