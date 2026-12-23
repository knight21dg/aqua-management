import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { buyerBalance, Change, Dataset, sharedCosts } from '@aquaflow/farm';
import { randomMobile, startApp } from './support';

type Api = Awaited<ReturnType<typeof startApp>>;
let api: Api;
before(async () => {
  api = await startApp();
});
after(() => api.app.close());

const today = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const START = '2026-01-01';
const now = () => new Date().toISOString();

/** A company with one farm of three ponds: 1,000, 2,000 and 3,000 square metres. */
async function company() {
  const owner = await api.login();
  const made = await api.call('POST', '/tenants', {
    token: owner.access,
    headers: { 'idempotency-key': randomUUID() },
    body: { companyName: 'Sales Aqua', farmName: 'North', ponds: [{ areaM2: 1000 }, { areaM2: 2000 }, { areaM2: 3000 }] },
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
  const ponds = [...first.ponds].sort((a, b) => Number(a.areaM2) - Number(b.areaM2)).map((p) => p.id);
  const crop = async (pondId: string, date = START) => {
    const id = randomUUID();
    assert.equal(await push('crop.start', { id, pondId, species: 'vannamei', startDate: date, stocking: { date, plCount: 1000 } }), 'applied');
    return id;
  };
  const split = (extra: object = {}) => ({
    id: randomUUID(), farmId, by: 'area', category: 'power', amountPaise: 1000, localDate: today, occurredAt: now(), ...extra,
  });
  const join = async (role: string, scopes: object[]) => {
    const mobile = randomMobile();
    const invite = await api.call('POST', '/invites', { token, body: { mobile, role, scopes } });
    const person = await api.login(mobile);
    await api.call('POST', `/me/invites/${invite.body.id}/accept`, { token: person.access });
    return (await api.call('POST', '/auth/tenants/switch', { token: person.access, body: { tenantId } })).body.accessToken as string;
  };
  return { token, push, pushAs, changes, data, farmId, ponds, crop, split, join };
}

test('a farm bill is split by area over running ponds, and removed whole', async () => {
  const f = await company();
  assert.equal(await f.push('money.split', f.split()), 'no_running_crop');
  const [a, b] = [await f.crop(f.ponds[0]!), await f.crop(f.ponds[1]!)];
  const bill = f.split();
  assert.equal(await f.push('money.split', bill), 'applied');

  let data = await f.data();
  const cost = (id: string) => data.money(id, 'expense').map((m) => m.data.amountPaise);
  assert.deepEqual([cost(a), cost(b)], [[333], [667]], 'a third and two thirds, to the paisa; the empty pond takes nothing');
  assert.deepEqual(sharedCosts(data).map((s) => [s.id, s.paise, s.by, s.shares.length]), [[bill.id, 1000, 'area', 2]]);

  assert.equal(await f.push('money.split', f.split()), 'duplicate_shared');
  assert.equal(await f.push('money.split', f.split({ note: 'Second meter', by: 'equal' })), 'applied');
  data = await f.data();
  assert.deepEqual(cost(a), [333, 500]);

  // One share cannot be changed alone.
  const share = data.money(a, 'expense')[0]!;
  assert.equal(await f.push('money.void', { id: share.id }), 'shared_cost');
  const instead = { id: randomUUID(), cropId: a, type: 'expense', localDate: today, occurredAt: now(), data: { category: 'power', amountPaise: 1 }, supersedesId: share.id };
  assert.equal(await f.push('money.create', instead), 'shared_cost');

  assert.equal(await f.push('money.unsplit', { id: bill.id }), 'applied');
  assert.equal(await f.push('money.unsplit', { id: bill.id }), 'unknown_record');
  data = await f.data();
  assert.deepEqual([cost(a), cost(b)], [[500], [500]]);

  // A closed crop keeps what it was reported with, and takes no new share.
  assert.equal(await f.push('crop.close', { cropId: a }), 'applied');
  assert.equal(await f.push('money.unsplit', { id: sharedCosts(data)[0]!.id }), 'shared_closed');
  assert.equal(await f.push('money.split', f.split({ category: 'labour' })), 'applied');
  data = await f.data();
  assert.deepEqual([cost(a), cost(b)], [[500], [500, 1000]]);

  // A crop that began later has no part in an earlier bill.
  assert.equal(await f.push('money.split', f.split({ localDate: '2025-12-31' })), 'no_running_crop');
  assert.equal(await f.push('money.split', f.split({ amountPaise: 0 })), 'invalid');
  assert.equal(await f.push('money.split', f.split({ by: 'biomass' })), 'invalid');
});

test('a farm bill of something bought into stock is refused', async () => {
  const f = await company();
  await f.crop(f.ponds[0]!);
  const product = randomUUID();
  await f.push('product.create', { id: product, name: 'Diesel', type: 'diesel', unit: 'litre' });
  await f.push('record.create', {
    id: randomUUID(), farmId: f.farmId, type: 'receipt', localDate: today, occurredAt: now(),
    data: { productId: product, quantity: 1000 }, money: { id: randomUUID(), totalPaise: 100, payment: 'cash' },
  });
  assert.equal(await f.push('money.split', f.split({ category: 'diesel' })), 'use_stock');
});

test('a buyer owes for harvests until payments are recorded', async () => {
  const f = await company();
  const crop = await f.crop(f.ponds[0]!);
  const [buyer, other, dealer] = [randomUUID(), randomUUID(), randomUUID()];
  await f.push('party.create', { id: buyer, kind: 'buyer', name: 'Buyer A', openingBalancePaise: -5000 });
  await f.push('party.create', { id: other, kind: 'buyer', name: 'Buyer B' });
  await f.push('party.create', { id: dealer, kind: 'dealer', name: 'Dealer' });
  const harvest = (extra: object, final = false) => ({
    id: randomUUID(), cropId: crop, type: 'harvest', localDate: today, occurredAt: now(),
    data: { weightG: 10_000, countPerKg: 40, final }, money: { id: randomUUID(), pricePerKgPaise: 30_000, deductionsPaise: 1000, ...extra },
  });
  assert.equal(await f.push('record.create', harvest({ buyerId: dealer })), 'not_a_buyer');
  assert.equal(await f.push('record.create', harvest({ buyerId: randomUUID() })), 'unknown_party');
  assert.equal(await f.push('record.create', harvest({ buyerId: buyer })), 'applied');
  assert.equal(buyerBalance(await f.data(), buyer), 5000 + 299_000);

  const pay = (extra: object = {}, buyerId = buyer) => ({
    id: randomUUID(), type: 'buyer_payment', localDate: today, occurredAt: now(), data: { buyerId, amountPaise: 100_000 }, ...extra,
  });
  const paid = pay();
  assert.equal(await f.push('money.create', paid), 'applied');
  assert.equal(await f.push('money.create', pay()), 'duplicate_money', 'the same payment typed twice is held');
  assert.equal(await f.push('money.create', pay({}, other)), 'applied', 'another buyer paying the same is not');
  assert.equal(await f.push('money.create', pay({}, dealer)), 'not_a_buyer');
  assert.equal(await f.push('money.create', pay({ cropId: crop })), 'invalid');
  assert.equal(buyerBalance(await f.data(), buyer), 204_000);

  // Correcting and removing a payment.
  const fixed = pay({ supersedesId: paid.id, data: { buyerId: buyer, amountPaise: 150_000 } });
  assert.equal(await f.push('money.create', fixed), 'applied');
  assert.equal(buyerBalance(await f.data(), buyer), 154_000);
  assert.equal(await f.push('money.void', { id: fixed.id }), 'applied');
  assert.equal(buyerBalance(await f.data(), buyer), 304_000);

  // The buyer of the last harvest is named after the crop has closed. The income does not change.
  const last = harvest({}, true);
  assert.equal(await f.push('record.create', last), 'applied');
  assert.equal(await f.push('money.buyer', { id: last.money.id, buyerId: dealer }), 'not_a_buyer');
  assert.equal(await f.push('money.buyer', { id: last.money.id, buyerId: other }), 'applied');
  assert.equal(await f.push('money.buyer', { id: last.money.id, buyerId: buyer }), 'already_corrected');
  let data = await f.data();
  assert.equal(buyerBalance(data, other), 299_000 - 100_000);
  const prices = data.money(crop, 'harvest_money');
  assert.deepEqual(prices.map((m) => m.data.pricePerKgPaise), [30_000, 30_000], 'each harvest is priced once');

  // Removing the harvest takes the sale off the buyer.
  assert.equal(await f.push('record.void', { id: last.id }), 'applied');
  data = await f.data();
  assert.equal(buyerBalance(data, other), -100_000);
  assert.equal(data.money(crop, 'harvest_money').length, 1);

  const log = (await api.call('GET', '/audit', { token: f.token })).body.entries;
  assert.ok(log.some((e: any) => e.action === 'money.buyer'));
});

test('only those who may edit money, within their own farm and company', async () => {
  const f = await company();
  const g = await company();
  const crop = await f.crop(f.ponds[0]!);
  const buyer = randomUUID();
  await f.push('party.create', { id: buyer, kind: 'buyer', name: 'Buyer' });
  const money = { id: randomUUID(), pricePerKgPaise: 100, deductionsPaise: 0 };
  await f.push('record.create', {
    id: randomUUID(), cropId: crop, type: 'harvest', localDate: today, occurredAt: now(), data: { weightG: 1000, countPerKg: 40, final: false }, money,
  });
  const bill = f.split();
  assert.equal(await f.push('money.split', bill), 'applied');
  const tries: [string, object][] = [
    ['money.split', f.split({ note: 'x' })],
    ['money.unsplit', { id: bill.id }],
    ['money.buyer', { id: money.id, buyerId: buyer }],
    ['money.create', { id: randomUUID(), type: 'buyer_payment', localDate: today, occurredAt: now(), data: { buyerId: buyer, amountPaise: 1 } }],
  ];

  const worker = await f.join('worker', [{ kind: 'pond', targetId: f.ponds[0] }]);
  for (const [type, data] of tries) assert.equal(await f.pushAs(worker, type, data), 'forbidden', type);
  assert.deepEqual((await f.changes(worker)).filter((c) => c.entity === 'money' || c.entity === 'party'), []);

  for (const [type, data] of tries) assert.notEqual(await g.push(type, data), 'applied', `another company: ${type}`);
  assert.equal(sharedCosts(await f.data()).length, 1);
  assert.equal(sharedCosts(await g.data()).length, 0);

  // An accountant of one farm splits its bills but does not see or record what buyers pay the company.
  const accountant = await f.join('accountant', [{ kind: 'farm', targetId: f.farmId }]);
  assert.equal(await f.pushAs(accountant, ...tries[0]!), 'applied');
  assert.equal(await f.pushAs(accountant, ...tries[3]!), 'forbidden');
  assert.equal(await f.pushAs(accountant, ...tries[1]!), 'applied');
});
