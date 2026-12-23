import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { Change, Dataset, lowStock, stockBook } from '@aquaflow/farm';
import { randomMobile, startApp } from './support';

type Api = Awaited<ReturnType<typeof startApp>>;
let api: Api;
before(async () => {
  api = await startApp();
});
after(() => api.app.close());

const today = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const day = (ago: number) => new Date(Date.parse(today) - ago * 86_400_000).toISOString().slice(0, 10);
const now = () => new Date().toISOString();

/** A company whose farm has one pond with a running crop and 100 kg of feed bought for ₹10 a kilogram. */
async function company() {
  const owner = await api.login();
  const made = await api.call('POST', '/tenants', {
    token: owner.access,
    headers: { 'idempotency-key': randomUUID() },
    body: { companyName: 'Stock Aqua', farmName: 'North', ponds: [{ areaM2: 1000 }] },
  });
  const token = made.body.accessToken as string;
  const tenantId = made.body.tenantId as string;
  const pushAs = async (as: string, type: string, data: object) => {
    const r = (await api.call('POST', '/sync/push', { token: as, body: { ops: [{ opId: randomUUID(), type, data }] } })).body.results[0];
    return (r.reason ?? r.status) as string;
  };
  const push = (type: string, data: object) => pushAs(token, type, data);
  const changes = async (as = token) => (await api.call('GET', '/sync/pull?cursor=0', { token: as })).body.changes as Change[];
  const data = async () => new Dataset(await changes());
  const first = await data();
  const farmId = first.farms[0]!.id;
  const pondId = first.ponds[0]!.id;
  const [feed, crop] = [randomUUID(), randomUUID()];
  const record = (type: string, at: object, body: object, localDate = today, extra: object = {}) => ({
    id: randomUUID(), type, localDate, occurredAt: now(), data: body, ...at, ...extra,
  });
  const count = (quantity: number, extra: object = {}) => record('count', { farmId }, { productId: feed, quantity, ...extra });
  assert.equal(await push('product.create', { id: feed, name: 'Feed', type: 'feed', unit: 'kg' }), 'applied');
  const money = { id: randomUUID(), totalPaise: 100_000, payment: 'cash' };
  assert.equal(await push('record.create', record('receipt', { farmId }, { productId: feed, quantity: 100_000 }, day(10), { money })), 'applied');
  assert.equal(
    await push('crop.start', { id: crop, pondId, species: 'vannamei', startDate: day(9), stocking: { date: day(9), plCount: 1000 } }),
    'applied',
  );
  const join = async (role: string, scopes: object[]) => {
    const mobile = randomMobile();
    const invite = await api.call('POST', '/invites', { token, body: { mobile, role, scopes } });
    const person = await api.login(mobile);
    await api.call('POST', `/me/invites/${invite.body.id}/accept`, { token: person.access });
    return (await api.call('POST', '/auth/tenants/switch', { token: person.access, body: { tenantId } })).body.accessToken as string;
  };
  return { token, push, pushAs, changes, data, farmId, pondId, feed, crop, record, count, join };
}

test('a count sets the stock, costs no pond, and can be removed', async () => {
  const f = await company();
  assert.equal(await f.push('record.create', f.record('feed', { cropId: f.crop }, { mealNo: 1, quantityG: 40_000, productId: f.feed }, day(1))), 'applied');
  const count = f.count(50_000, { reason: 'spoiled', note: 'Wet bags' });
  assert.equal(await f.push('record.create', count), 'applied');

  let data = await f.data();
  let stock = stockBook(data);
  assert.deepEqual([stock.lines[0]!.quantity, stock.lines[0]!.valuePaise], [50_000, 50_000]);
  assert.deepEqual(stock.counts.get(count.id), { difference: -10_000, lossPaise: 10_000 });
  assert.equal([...stock.uses.values()][0]!.costPaise, 40_000, 'the pond pays only for what it used');

  const log = (await api.call('GET', '/audit', { token: f.token })).body.entries;
  assert.ok(log.some((e: any) => e.detail?.data?.id === count.id || JSON.stringify(e.detail).includes(count.id)), 'counts are in the history');

  // Closing keeps the same costs the website and phone show.
  assert.equal(await f.push('crop.close', { cropId: f.crop }), 'applied');
  data = await f.data();
  assert.deepEqual(Object.values(data.find('crop', f.crop)!.frozenStock!), [[40_000, 0]]);

  assert.equal(await f.push('record.void', { id: count.id }), 'applied');
  stock = stockBook(await f.data());
  assert.equal(stock.lines[0]!.quantity, 60_000);
});

test('a closed crop\'s cost takes in a count made before it used the stock', async () => {
  const f = await company();
  const early = { ...f.count(90_000, { reason: 'lost' }), localDate: day(5) };
  assert.equal(await f.push('record.create', early), 'applied');
  assert.equal(await f.push('record.create', f.record('feed', { cropId: f.crop }, { mealNo: 1, quantityG: 95_000, productId: f.feed }, day(1))), 'applied');
  assert.equal(await f.push('crop.close', { cropId: f.crop }), 'applied');
  const data = await f.data();
  const frozen = Object.values(data.find('crop', f.crop)!.frozenStock!);
  assert.deepEqual(frozen, [[90_000, 5_000]], '10 kg had gone, so 5 kg of the feed has no bill');
  const live = stockBook(data).live;
  assert.deepEqual([...live.values()].map((u) => [u.costPaise, u.shortQuantity]), frozen);
});

test('low stock: a lowest amount, or few days of feed', async () => {
  const f = await company();
  const low = async () => {
    const data = await f.data();
    return lowStock(data, stockBook(data), today).map((l) => [l.quantity, l.daysLeft]);
  };
  assert.deepEqual(await low(), []);
  assert.equal(await f.push('product.update', { id: f.feed, name: 'Feed', minQuantity: 100_000 }), 'applied');
  assert.deepEqual(await low(), [[100_000, null]]);
  assert.equal(await f.push('product.update', { id: f.feed, name: 'Feed A' }), 'applied');
  assert.deepEqual(await low(), [[100_000, null]], 'renaming, as older phones do, keeps the amount');
  assert.equal(await f.push('product.update', { id: f.feed, name: 'Feed A', minQuantity: null }), 'applied');
  assert.deepEqual(await low(), []);
  assert.equal(await f.push('product.update', { id: f.feed, name: 'Feed A', minQuantity: -1 }), 'invalid');
  await f.push('record.create', f.record('feed', { cropId: f.crop }, { mealNo: 1, quantityG: 30_000, productId: f.feed }, day(2)));
  await f.push('record.create', f.record('feed', { cropId: f.crop }, { mealNo: 1, quantityG: 30_000, productId: f.feed }, day(1)));
  assert.deepEqual(await low(), [[40_000, 1]]);
});

test('what a count must say, and who may make one', async () => {
  const f = await company();
  const g = await company();
  assert.equal(await f.push('record.create', f.count(-1)), 'invalid');
  assert.equal(await f.push('record.create', f.count(1, { reason: 'because' })), 'invalid');
  assert.equal(await f.push('record.create', { ...f.count(1), farmId: undefined, cropId: f.crop }), 'invalid');
  assert.equal(await f.push('record.create', f.record('count', { farmId: f.farmId }, { productId: randomUUID(), quantity: 1 })), 'unknown_product');
  assert.equal(await f.push('record.create', { ...f.count(1), money: { id: randomUUID(), totalPaise: 1, payment: 'cash' } }), 'invalid');

  const count = f.count(0, { reason: 'lost' });
  assert.equal(await f.push('record.create', count), 'applied', 'an empty store can be counted');

  const worker = await f.join('worker', [{ kind: 'pond', targetId: f.pondId }]);
  assert.equal(await f.pushAs(worker, 'record.create', f.count(1)), 'forbidden');
  assert.equal(await f.pushAs(worker, 'record.void', { id: count.id }), 'forbidden');
  assert.ok(!(await f.changes(worker)).some((c) => c.data.id === count.id), 'a worker is not sent the store');

  const keeper = await f.join('storekeeper', [{ kind: 'farm', targetId: f.farmId }]);
  assert.equal(await f.pushAs(keeper, 'record.create', f.count(5_000, { reason: 'missed_entry' })), 'applied');

  assert.notEqual(await g.push('record.create', f.count(1)), 'applied');
  assert.notEqual(await g.push('record.void', { id: count.id }), 'applied');
  assert.notEqual(await g.push('product.update', { id: f.feed, name: 'x', minQuantity: 1 }), 'applied');
});
