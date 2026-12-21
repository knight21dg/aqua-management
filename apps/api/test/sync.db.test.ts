import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import { PrismaClient } from '@prisma/client';
import { withTenant } from '../src/shared/tenancy';
import { APP_DATABASE_URL, startApp } from './support';

const prisma = new PrismaClient({ datasourceUrl: APP_DATABASE_URL });
let api: Awaited<ReturnType<typeof startApp>>;

before(async () => {
  api = await startApp();
});
after(async () => {
  await api.app.close();
  await prisma.$disconnect();
});

const today = new Date().toISOString().slice(0, 10);

interface Change {
  entity: string;
  data: Record<string, any>;
}

/** A company with two ponds, and helpers that talk to the sync endpoints. */
async function farm() {
  const me = await api.login();
  const signup = await api.call('POST', '/tenants', {
    token: me.access,
    headers: { 'idempotency-key': randomUUID() },
    body: { companyName: 'Sync Aqua', farmName: 'Farm', ponds: [{ areaM2: 4000 }, { areaM2: 5000 }] },
  });
  const token = signup.body.accessToken as string;
  const tenantId = signup.body.tenantId as string;

  const send = async (...ops: { type: string; data: object; opId?: string }[]) => {
    const res = await api.call('POST', '/sync/push', {
      token,
      body: { ops: ops.map((o) => ({ opId: randomUUID(), ...o })) },
    });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    return res.body.results as { status: string; reason?: string; repeat?: boolean; fields?: string[] }[];
  };
  const pull = async (cursor = 0) => {
    const res = await api.call('GET', `/sync/pull?cursor=${cursor}`, { token });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    return res.body as { changes: Change[]; cursor: number; more: boolean };
  };
  const all = async (entity: string) => (await pull()).changes.filter((c) => c.entity === entity).map((c) => c.data);
  const ponds = await all('pond');

  const startCrop = (pondId: string = ponds[0]!.id, stocked = true) => {
    const id = randomUUID();
    return {
      id,
      op: {
        type: 'crop.start',
        data: {
          id,
          pondId,
          species: 'vannamei',
          startDate: today,
          ...(stocked ? { stocking: { date: today, plCount: 100000 } } : {}),
        },
      },
    };
  };
  const record = (cropId: string, type: string, data: object, extra: object = {}) => ({
    type: 'record.create',
    data: { id: randomUUID(), cropId, type, localDate: today, occurredAt: new Date().toISOString(), data, ...extra },
  });

  return { me, token, tenantId, ponds, send, pull, all, startCrop, record };
}

const feed = { mealNo: 1, quantityG: 25000 };

describe('sync', () => {
  test('the first pull is a full snapshot, parents first', async () => {
    const f = await farm();
    const first = await f.pull();
    assert.deepEqual(
      first.changes.map((c) => c.entity),
      ['farm', 'pond', 'pond'],
    );
    assert.equal(first.more, false);
    assert.deepEqual((await f.pull(first.cursor)).changes, []);
  });

  test('a value the database cannot store is rejected, and what follows still arrives', async () => {
    const f = await farm();
    const crop = f.startCrop();
    await f.send(crop.op);
    const results = await f.send(
      f.record(crop.id, 'mortality', { count: 1 }, { occurredAt: '20261221' }),
      f.record(crop.id, 'mortality', { count: 2 }, { occurredAt: '2026-W01' }),
      f.record(crop.id, 'mortality', { count: 3, note: 'a\u0000b' }),
      f.record(crop.id, 'feed', feed),
    );
    assert.deepEqual(results.map((r) => r.status), ['rejected', 'rejected', 'rejected', 'applied']);
    assert.deepEqual(results[0]!.fields, ['occurredAt']);
    assert.equal((await f.all('record')).length, 1);
  });

  test('the same batch sent three times creates one set of records', async () => {
    const f = await farm();
    const crop = f.startCrop();
    const batch = [crop.op, f.record(crop.id, 'feed', feed)].map((o) => ({ ...o, opId: randomUUID() }));
    const first = await f.send(...batch);
    assert.deepEqual(first.map((r) => r.status), ['applied', 'applied']);
    for (let i = 0; i < 2; i++) {
      const again = await f.send(...batch);
      assert.deepEqual(again.map((r) => [r.status, r.repeat]), [['applied', true], ['applied', true]]);
    }
    assert.equal((await f.all('record')).length, 1);
    assert.equal((await f.all('crop')).length, 1);
  });

  test('concurrent delivery of one operation applies it once', async () => {
    const f = await farm();
    const crop = f.startCrop();
    await f.send(crop.op);
    const op = { ...f.record(crop.id, 'mortality', { count: 5 }), opId: randomUUID() };
    const results = await Promise.all([1, 2, 3, 4].map(() => f.send(op)));
    assert.equal(results.filter((r) => !r[0]!.repeat).length, 1);
    assert.equal((await f.all('record')).length, 1);
  });

  test('the same meal from two phones is held for review, not counted twice', async () => {
    const f = await farm();
    const crop = f.startCrop();
    await f.send(crop.op);
    const results = await Promise.all([
      f.send(f.record(crop.id, 'feed', feed)),
      f.send(f.record(crop.id, 'feed', { mealNo: 1, quantityG: 26000 })),
    ]);
    assert.deepEqual(results.map((r) => r[0]!.status).sort(), ['applied', 'needs_review']);
    const records = await f.all('record');
    assert.deepEqual(records.map((r) => r.status).sort(), ['active', 'review']);

    // The owner keeps the second one: it replaces the first.
    const held = records.find((r) => r.status === 'review')!;
    assert.equal((await f.send({ type: 'record.accept', data: { id: held.id } }))[0]!.status, 'applied');
    const after = await f.all('record');
    assert.equal(after.find((r) => r.id === held.id)!.status, 'active');
    assert.equal(after.find((r) => r.id !== held.id)!.status, 'superseded');
  });

  test('a correction supersedes; a second correction of the old row is held', async () => {
    const f = await farm();
    const crop = f.startCrop();
    const first = f.record(crop.id, 'feed', feed);
    await f.send(crop.op, first);
    const fix = (quantityG: number) =>
      f.record(crop.id, 'feed', { mealNo: 1, quantityG }, { supersedesId: first.data.id });
    assert.equal((await f.send(fix(20000)))[0]!.status, 'applied');
    const late = await f.send(fix(30000));
    assert.deepEqual([late[0]!.status, late[0]!.reason], ['needs_review', 'already_corrected']);
    const active = (await f.all('record')).filter((r) => r.status === 'active');
    assert.deepEqual(active.map((r) => r.data.quantityG), [20000]);
  });

  test('accepting a late correction replaces the correction that got there first', async () => {
    const f = await farm();
    const crop = f.startCrop();
    const dead = (count: number, supersedesId?: string) => f.record(crop.id, 'mortality', { count }, { supersedesId });
    const original = dead(100);
    await f.send(crop.op, original);
    const first = dead(90, original.data.id);
    await f.send(first);
    const second = dead(85, first.data.id);
    await f.send(second);
    // Another phone still holds the original.
    const late = dead(80, original.data.id);
    assert.equal((await f.send(late))[0]!.reason, 'already_corrected');
    // The replaced original cannot be removed as if it still counted.
    assert.equal((await f.send({ type: 'record.void', data: { id: original.data.id } }))[0]!.reason, 'already_corrected');

    assert.equal((await f.send({ type: 'record.accept', data: { id: late.data.id } }))[0]!.status, 'applied');
    const counted = (await f.all('record')).filter((r) => r.type === 'mortality' && r.status === 'active');
    assert.deepEqual(counted.map((r) => r.data.count), [80]);
  });

  test('the same holds for money', async () => {
    const f = await farm();
    const crop = f.startCrop();
    const bill = (amountPaise: number, supersedesId?: string) => ({
      type: 'money.create',
      data: {
        id: randomUUID(), cropId: crop.id, type: 'expense', localDate: today, occurredAt: new Date().toISOString(),
        data: { category: 'labour', amountPaise }, supersedesId,
      },
    });
    const original = bill(500);
    const first = bill(450, original.data.id);
    await f.send(crop.op, original, first);
    const late = bill(400, original.data.id);
    assert.equal((await f.send(late))[0]!.reason, 'already_corrected');
    assert.equal((await f.send({ type: 'money.void', data: { id: original.data.id } }))[0]!.reason, 'already_corrected');
    assert.equal((await f.send({ type: 'money.accept', data: { id: late.data.id } }))[0]!.status, 'applied');
    const counted = (await f.all('money')).filter((m) => m.status === 'active');
    assert.deepEqual(counted.map((m) => m.data.amountPaise), [400]);
  });

  test('one active crop per pond, even when two arrive together', async () => {
    const f = await farm();
    const results = await Promise.all([f.send(f.startCrop().op), f.send(f.startCrop().op)]);
    assert.deepEqual(results.map((r) => r[0]!.status).sort(), ['applied', 'rejected']);
    assert.ok(results.some((r) => r[0]!.reason === 'pond_has_active_crop'));
  });

  test('final harvest closes the crop; later entries wait for review', async () => {
    const f = await farm();
    const crop = f.startCrop();
    const money = { id: randomUUID(), pricePerKgPaise: 32000, deductionsPaise: 1000 };
    const results = await f.send(
      crop.op,
      f.record(crop.id, 'harvest', { weightG: 3_000_000, countPerKg: 40, final: true }, { money }),
      f.record(crop.id, 'feed', feed),
      { type: 'record.void', data: { id: randomUUID() } },
    );
    assert.deepEqual(results.map((r) => r.status), ['applied', 'applied', 'needs_review', 'rejected']);
    assert.equal(results[2]!.reason, 'crop_closed');
    assert.equal((await f.all('crop'))[0]!.status, 'closed');
    const saved = await f.all('money');
    assert.deepEqual([saved[0]!.type, saved[0]!.status, saved[0]!.data.pricePerKgPaise], ['harvest_money', 'active', 32000]);
    // The pond is free for the next crop.
    assert.equal((await f.send(f.startCrop().op))[0]!.status, 'applied');
  });

  test('preparation, stocking and closing', async () => {
    const f = await farm();
    const crop = f.startCrop(f.ponds[1]!.id, false);
    const harvest = f.record(crop.id, 'harvest', { weightG: 1000, countPerKg: 40, final: false });
    const results = await f.send(
      crop.op,
      harvest,
      { type: 'crop.stock', data: { cropId: crop.id, date: today, plCount: 5000 } },
      { type: 'crop.stock', data: { cropId: crop.id, date: today, plCount: 9 } },
      { type: 'crop.close', data: { cropId: crop.id } },
    );
    assert.deepEqual(
      results.map((r) => r.reason ?? r.status),
      ['applied', 'crop_not_stocked', 'applied', 'already_stocked', 'applied'],
    );
  });

  test('bad operations are rejected one by one and nothing of them is saved', async () => {
    const f = await farm();
    const crop = f.startCrop();
    const results = await f.send(
      crop.op,
      f.record(crop.id, 'feed', { mealNo: 1, quantityG: -5 }),
      f.record(crop.id, 'water', { session: 'morning' }),
      f.record(crop.id, 'feed', { ...feed, tenantId: randomUUID() }),
      f.record(randomUUID(), 'feed', feed),
      f.record(crop.id, 'feed', feed, { localDate: '2999-01-01' }),
      f.record(crop.id, 'feed', feed, { localDate: '2026-02-30' }),
      f.record(crop.id, 'feed', feed, { money: { id: randomUUID(), pricePerKgPaise: 1, deductionsPaise: 0 } }),
      { type: 'constructor', data: {} },
      f.record(crop.id, 'feed', feed),
    );
    assert.deepEqual(
      results.map((r) => r.reason ?? r.status),
      ['applied', 'invalid', 'invalid', 'invalid', 'unknown_crop', 'future_date', 'invalid', 'invalid', 'unknown_operation', 'applied'],
    );
    assert.equal((await f.all('record')).length, 1);
  });

  test('a harvest whose money is invalid saves neither', async () => {
    const f = await farm();
    const crop = f.startCrop();
    const money = { id: randomUUID(), pricePerKgPaise: -1, deductionsPaise: 0 };
    const results = await f.send(
      crop.op,
      f.record(crop.id, 'harvest', { weightG: 1000, countPerKg: 40, final: true }, { money }),
    );
    assert.equal(results[1]!.status, 'rejected');
    assert.equal((await f.all('record')).length, 0);
    assert.equal((await f.all('crop'))[0]!.status, 'stocked');
  });

  test('money entries, corrections and removal', async () => {
    const f = await farm();
    const crop = f.startCrop();
    const money = (type: string, data: object, extra: object = {}) => ({
      type: 'money.create',
      data: { id: randomUUID(), cropId: crop.id, type, localDate: today, occurredAt: new Date().toISOString(), data, ...extra },
    });
    const bill = money('expense', { category: 'feed', amountPaise: 500000 });
    const results = await f.send(
      crop.op,
      bill,
      money('expense', { category: 'feed', amountPaise: 450000 }, { supersedesId: bill.data.id }),
      money('expected_price', { pricePerKgPaise: 30000, deductionBp: 500 }),
      money('expense', { category: 'bribes', amountPaise: 1 }),
    );
    assert.deepEqual(results.map((r) => r.status), ['applied', 'applied', 'applied', 'applied', 'rejected']);
    const saved = await f.all('money');
    assert.deepEqual(saved.map((m) => m.status).sort(), ['active', 'active', 'superseded']);
    const active = saved.find((m) => m.type === 'expense' && m.status === 'active')!;
    await f.send({ type: 'money.void', data: { id: active.id } });
    assert.equal((await f.all('money')).find((m) => m.id === active.id)!.status, 'void');
  });

  test('new farms and ponds reach the other phone', async () => {
    const f = await farm();
    const { cursor } = await f.pull();
    const farmId = randomUUID();
    await f.send(
      { type: 'farm.create', data: { id: farmId, name: 'Second', place: 'Bhimavaram' } },
      {
        type: 'pond.create',
        data: { id: randomUUID(), farmId, name: 'East', areaM2: 8000, depthM: 1.5, pondType: 'lined', aeratorCount: 4 },
      },
    );
    const next = await f.pull(cursor);
    assert.deepEqual(next.changes.map((c) => c.entity), ['farm', 'pond']);
    assert.equal(next.changes[1]!.data.aeratorCount, 4);
  });

  test('another company cannot touch these crops, and ids cannot be reused across companies', async () => {
    const mine = await farm();
    const crop = mine.startCrop();
    const entry = mine.record(crop.id, 'feed', feed);
    await mine.send(crop.op, entry);

    const theirs = await farm();
    const theirCrop = theirs.startCrop();
    const results = await theirs.send(
      theirs.record(crop.id, 'feed', feed),
      { type: 'record.void', data: { id: entry.data.id } },
      theirs.startCrop(mine.ponds[1]!.id).op,
      theirCrop.op,
      { type: 'record.create', data: { ...entry.data, cropId: theirCrop.id } },
    );
    assert.deepEqual(
      results.map((r) => r.reason ?? r.status),
      ['unknown_crop', 'unknown_record', 'unknown_pond', 'applied', 'conflict'],
    );
    assert.equal((await theirs.all('record')).length, 0);
    assert.equal((await mine.all('record'))[0]!.status, 'active');
  });

  test('a role without permission neither pushes nor pulls', async () => {
    const f = await farm();
    await withTenant(prisma, f.tenantId, (tx) =>
      tx.membership.updateMany({ where: { userId: f.me.userId }, data: { roleKey: 'nobody' } }),
    );
    assert.equal((await api.call('GET', '/sync/pull?cursor=0', { token: f.token })).status, 403);
    const push = await api.call('POST', '/sync/push', {
      token: f.token,
      body: { ops: [{ opId: randomUUID(), type: 'crop.close', data: {} }] },
    });
    assert.equal(push.status, 403);
  });

  test('changes page without gaps', async () => {
    const f = await farm();
    const crop = f.startCrop();
    await f.send(crop.op);
    for (let batch = 0; batch < 6; batch++) {
      await f.send(...Array.from({ length: 100 }, () => f.record(crop.id, 'mortality', { count: 1 })));
    }
    const seen = new Set<string>();
    let cursor = 0;
    let more = true;
    let pages = 0;
    while (more) {
      const page = await f.pull(cursor);
      page.changes.filter((c) => c.entity === 'record').forEach((c) => seen.add(c.data.id));
      ({ cursor, more } = page);
      pages++;
    }
    assert.equal(seen.size, 600);
    assert.equal(pages, 2);
  });

  test('stock: products, a credit purchase, use on a pond and a dealer payment', async () => {
    const f = await farm();
    const farmId = (await f.all('farm'))[0]!.id;
    const [product, medicine, dealer] = [randomUUID(), randomUUID(), randomUUID()];
    const crop = f.startCrop();
    const money = { id: randomUUID(), totalPaise: 9_000_000, payment: 'credit', dealerId: dealer };
    const receipt = (extra: object) => ({
      type: 'record.create',
      data: {
        id: randomUUID(), farmId, type: 'receipt', localDate: today, occurredAt: new Date().toISOString(),
        data: { productId: product, quantity: 1_000_000, batchNo: 'B1' }, money, ...extra,
      },
    });
    const bill = receipt({});
    const payment = {
      type: 'money.create',
      data: {
        id: randomUUID(), type: 'dealer_payment', localDate: today, occurredAt: new Date().toISOString(),
        data: { dealerId: dealer, amountPaise: 2_000_000 },
      },
    };
    const results = await f.send(
      { type: 'product.create', data: { id: product, name: 'Feed 2mm', type: 'feed', unit: 'kg' } },
      { type: 'product.create', data: { id: medicine, name: 'Mineral', type: 'mineral', unit: 'kg' } },
      { type: 'dealer.create', data: { id: dealer, name: 'Sri Dealer', mobile: '+919000000009' } },
      bill,
      crop.op,
      f.record(crop.id, 'feed', { mealNo: 1, quantityG: 25000, productId: product }),
      f.record(crop.id, 'treatment', { productId: medicine, quantity: 500, withdrawalDays: 7 }),
      f.record(crop.id, 'issue', { productId: medicine, quantity: 100 }),
      payment,
    );
    assert.deepEqual(results.map((r) => r.reason ?? r.status), Array(9).fill('applied'));
    const saved = await f.all('money');
    assert.deepEqual(saved.map((m) => [m.type, m.cropId, m.status]).sort(), [
      ['dealer_payment', null, 'active'],
      ['purchase', null, 'active'],
    ]);
    assert.equal((await f.all('record')).find((r) => r.type === 'receipt')!.farmId, farmId);
    assert.equal((await f.all('product')).length, 2);
    assert.equal((await f.all('dealer'))[0]!.mobile, '+919000000009');

    // Feed bought into stock can no longer be typed in again as an expense; diesel can.
    const expense = (category: string) => ({
      type: 'money.create',
      data: {
        id: randomUUID(), cropId: crop.id, type: 'expense', localDate: today,
        occurredAt: new Date().toISOString(), data: { category, amountPaise: 100 },
      },
    });
    const again = await f.send(expense('feed'), expense('medicine'), expense('diesel'));
    assert.deepEqual(again.map((r) => r.reason ?? r.status), ['use_stock', 'applied', 'applied']);

    // The price follows its receipt.
    const wrong = await f.send({ type: 'money.void', data: { id: money.id } });
    assert.equal(wrong[0]!.reason, 'unknown_record');
    await f.send({ type: 'record.void', data: { id: bill.data.id } });
    assert.equal((await f.all('money')).find((m) => m.type === 'purchase')!.status, 'void');
    assert.equal((await f.send(expense('feed')))[0]!.status, 'applied');
  });

  test('stock operations are checked', async () => {
    const f = await farm();
    const farmId = (await f.all('farm'))[0]!.id;
    const mineral = randomUUID();
    const crop = f.startCrop();
    const money = { id: randomUUID(), totalPaise: 100, payment: 'cash' };
    const receipt = (change: object) => {
      const data = {
        id: randomUUID(), farmId, type: 'receipt', localDate: today, occurredAt: new Date().toISOString(),
        data: { productId: mineral, quantity: 1000 }, money: { ...money, id: randomUUID() }, ...change,
      };
      return { type: 'record.create', data };
    };
    const results = await f.send(
      { type: 'product.create', data: { id: randomUUID(), name: 'Feed', type: 'feed', unit: 'piece' } },
      { type: 'product.create', data: { id: mineral, name: 'Mineral', type: 'mineral', unit: 'kg' } },
      crop.op,
      receipt({ money: { ...money, payment: 'credit' } }),
      receipt({ money: { ...money, payment: 'credit', dealerId: randomUUID() } }),
      receipt({ money: { ...money, totalPaise: -1 } }),
      receipt({ cropId: crop.id }),
      receipt({ farmId: randomUUID() }),
      receipt({ data: { productId: randomUUID(), quantity: 1 } }),
      f.record(crop.id, 'feed', { mealNo: 1, quantityG: 1, productId: mineral }),
      f.record(crop.id, 'treatment', { productId: mineral, quantity: 0, withdrawalDays: 0 }),
      {
        type: 'money.create',
        data: {
          id: randomUUID(), type: 'dealer_payment', localDate: today, occurredAt: new Date().toISOString(),
          data: { dealerId: randomUUID(), amountPaise: 1 },
        },
      },
      receipt({}),
    );
    assert.deepEqual(
      results.map((r) => r.reason ?? r.status),
      ['invalid', 'applied', 'applied', 'invalid', 'unknown_dealer', 'invalid', 'invalid', 'unknown_farm',
        'unknown_product', 'invalid', 'invalid', 'unknown_dealer', 'applied'],
    );
    assert.equal((await f.all('record')).length, 1);

    const other = await farm();
    const stolen = await other.send(
      { type: 'product.create', data: { id: mineral, name: 'x', type: 'other', unit: 'kg' } },
      receipt({ id: randomUUID() }),
    );
    assert.deepEqual(stolen.map((r) => r.reason), ['conflict', 'unknown_farm']);
    assert.equal((await other.all('product')).length, 0);
  });

  test('farm limits and reminder time: saved, replaced, checked and kept per company', async () => {
    const f = await farm();
    const farmId = (await f.all('farm'))[0]!.id;
    const save = (limits: object, extra: object = {}) => ({
      type: 'settings.save',
      data: { farmId, limits, ...extra },
    });
    const results = await f.send(
      save({ doMin: 4, doCritical: 3, phMin: 7.5, phMax: 8.5 }, { reminderTime: '18:00' }),
      save({ doMin: 5 }),
      save({ phMin: 9, phMax: 8 }),
      save({ doCritical: 4, doMin: 3 }),
      save({ doMin: -1 }),
      save({ oxygen: 1 }),
      save({}, { reminderTime: '24:00' }),
      save({}, { farmId: randomUUID() }),
      { type: 'settings.save', data: { farmId } },
    );
    assert.deepEqual(
      results.map((r) => r.reason ?? r.status),
      ['applied', 'applied', 'invalid', 'invalid', 'invalid', 'invalid', 'invalid', 'unknown_farm', 'invalid'],
    );
    assert.deepEqual(await f.all('settings'), [{ id: farmId, farmId, reminderTime: null, limits: { doMin: 5 } }]);

    const other = await farm();
    const stolen = await other.send(save({ doMin: 1 }));
    assert.equal(stolen[0]!.reason, 'unknown_farm');
    assert.equal((await other.all('settings')).length, 0);
  });
});

describe('pilot fixes', () => {
  const now = () => new Date().toISOString();
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  const outcomes = (results: { status: string; reason?: string }[]) => results.map((r) => r.reason ?? r.status);

  const harvest = (f: Awaited<ReturnType<typeof farm>>, cropId: string) =>
    f.record(cropId, 'harvest', { weightG: 1000, countPerKg: 40, final: true }, {
      money: { id: randomUUID(), pricePerKgPaise: 30000, deductionsPaise: 0 },
    });
  const money = (type: string, data: object, extra: object = {}) => ({
    type: 'money.create',
    data: { id: randomUUID(), type, localDate: today, occurredAt: now(), data, ...extra },
  });
  const receipt = (farmId: string, productId: string, paise: number, extra: object = {}, quantity = 100_000) => ({
    type: 'record.create',
    data: {
      id: randomUUID(), farmId, type: 'receipt', localDate: today, occurredAt: now(),
      data: { productId, quantity, ...extra }, money: { id: randomUUID(), totalPaise: paise, payment: 'cash' },
    },
  });
  async function store() {
    const f = await farm();
    const farmId = (await f.all('farm'))[0]!.id as string;
    const product = randomUUID();
    await f.send({ type: 'product.create', data: { id: product, name: 'Feed', type: 'feed', unit: 'kg' } });
    return { f, farmId, product };
  }

  test('a delivery waits for its price, which is added once', async () => {
    const { f, farmId, product } = await store();
    const crop = f.startCrop();
    const priced = receipt(farmId, product, 0);
    const delivery = { type: 'record.create', data: { ...priced.data, money: undefined } };
    const use = f.record(crop.id, 'feed', { mealNo: 1, quantityG: 40_000, productId: product });
    await f.send(crop.op, delivery, use, { type: 'crop.close', data: { cropId: crop.id } });
    const frozen = async () => (await f.all('crop'))[0]!.frozenStock;
    // In the store at once, but what was used from it has no cost yet.
    assert.equal((await f.all('record')).filter((r) => r.type === 'receipt').length, 1);
    assert.equal((await f.all('money')).length, 0);
    assert.deepEqual(await frozen(), { [use.data.id]: [0, 40_000] });

    const price = (extra: object = {}) => ({
      type: 'money.price',
      data: { id: randomUUID(), recordId: delivery.data.id, totalPaise: 500_000, payment: 'cash', ...extra },
    });
    const results = await f.send(
      price({ payment: 'credit' }),
      price({ payment: 'credit', dealerId: randomUUID() }),
      price({ totalPaise: -1 }),
      price({ recordId: use.data.id }),
      price({ recordId: randomUUID() }),
      price(),
      price(),
    );
    assert.deepEqual(outcomes(results),
      ['invalid', 'unknown_dealer', 'invalid', 'unknown_record', 'unknown_record', 'applied', 'already_priced']);
    const [saved] = await f.all('money');
    assert.deepEqual([saved!.type, saved!.recordId, saved!.localDate, saved!.status],
      ['purchase', delivery.data.id, today, 'active']);

    // The closed crop keeps what it was closed with until the owner updates it.
    assert.deepEqual(await frozen(), { [use.data.id]: [0, 40_000] });
    await f.send({ type: 'crop.recost', data: { cropId: crop.id } });
    assert.deepEqual(await frozen(), { [use.data.id]: [200_000, 0] });
  });

  test('a delivery and the same purchase typed again are not both counted', async () => {
    const { f, farmId, product } = await store();
    const priced = receipt(farmId, product, 900_000);
    const delivery = { type: 'record.create', data: { ...priced.data, money: undefined } };
    assert.deepEqual(outcomes(await f.send(delivery, receipt(farmId, product, 900_000))), ['applied', 'duplicate_purchase']);
  });

  test('H1: removing a final harvest entered by mistake opens the crop again', async () => {
    const f = await farm();
    const crop = f.startCrop();
    const wrong = harvest(f, crop.id);
    await f.send(crop.op, wrong);
    assert.deepEqual(outcomes(await f.send({ type: 'record.void', data: { id: wrong.data.id } })), ['applied']);
    const saved = (await f.all('crop'))[0]!;
    assert.deepEqual([saved.status, saved.frozenStock], ['stocked', null]);
    assert.equal((await f.all('money'))[0]!.status, 'void');
    assert.deepEqual(outcomes(await f.send(f.record(crop.id, 'feed', feed))), ['applied']);
  });

  test('H1: not once the pond has a newer crop', async () => {
    const f = await farm();
    const crop = f.startCrop();
    const old = harvest(f, crop.id);
    await f.send(crop.op, old, f.startCrop().op);
    assert.deepEqual(outcomes(await f.send({ type: 'record.void', data: { id: old.data.id } })), ['pond_has_newer_crop']);
    assert.equal((await f.all('record'))[0]!.status, 'active');
  });

  test('the owner reopens a crop that was closed without a harvest', async () => {
    const f = await farm();
    const stocked = f.startCrop();
    const reopen = { type: 'crop.reopen', data: { cropId: stocked.id } };
    assert.deepEqual(outcomes(await f.send(stocked.op, reopen)), ['applied', 'crop_not_closed']);
    await f.send({ type: 'crop.close', data: { cropId: stocked.id } });
    assert.deepEqual(outcomes(await f.send(reopen)), ['applied']);
    const saved = (await f.all('crop'))[0]!;
    assert.deepEqual([saved.status, saved.frozenStock], ['stocked', null]);
    assert.deepEqual(outcomes(await f.send(f.record(stocked.id, 'feed', feed))), ['applied']);
  });

  test('a reopened crop that was never stocked is in preparation again', async () => {
    const f = await farm();
    const crop = f.startCrop(undefined, false);
    await f.send(crop.op, { type: 'crop.close', data: { cropId: crop.id } });
    await f.send({ type: 'crop.reopen', data: { cropId: crop.id } });
    assert.equal((await f.all('crop'))[0]!.status, 'preparation');
  });

  test('reopening keeps a final harvest to be corrected, and a new final one closes again', async () => {
    const f = await farm();
    const crop = f.startCrop();
    const wrong = harvest(f, crop.id);
    await f.send(crop.op, wrong);
    assert.deepEqual(outcomes(await f.send({ type: 'crop.reopen', data: { cropId: crop.id } })), ['applied']);
    assert.equal((await f.all('record'))[0]!.status, 'active');
    assert.deepEqual(outcomes(await f.send({ type: 'record.void', data: { id: wrong.data.id } })), ['applied']);
    assert.deepEqual(outcomes(await f.send(harvest(f, crop.id))), ['applied']);
    assert.equal((await f.all('crop'))[0]!.status, 'closed');
  });

  test('no reopening once the pond has a newer crop', async () => {
    const f = await farm();
    const old = f.startCrop();
    await f.send(old.op, { type: 'crop.close', data: { cropId: old.id } }, f.startCrop().op);
    assert.deepEqual(outcomes(await f.send({ type: 'crop.reopen', data: { cropId: old.id } })), ['pond_has_newer_crop']);
  });

  test('H2: the same purchase from two phones is held; accepting it counts both', async () => {
    const { f, farmId, product } = await store();
    const second = receipt(farmId, product, 900_000);
    const results = await f.send(
      receipt(farmId, product, 900_000),
      second,
      receipt(farmId, product, 900_000, { batchNo: 'A' }, 5000),
      receipt(farmId, product, 900_000, { batchNo: 'B' }, 5000),
    );
    assert.deepEqual(outcomes(results), ['applied', 'duplicate_purchase', 'applied', 'applied']);
    const price = (await f.all('money')).filter((m) => m.status === 'review');
    assert.equal(price.length, 1);
    await f.send({ type: 'record.accept', data: { id: second.data.id } });
    assert.ok((await f.all('record')).every((r) => r.status === 'active'));
    assert.ok((await f.all('money')).every((m) => m.status === 'active'));
  });

  test('H2: the same payment or expense twice is held', async () => {
    const f = await farm();
    const crop = f.startCrop();
    const dealerId = randomUUID();
    const pay = () => money('dealer_payment', { dealerId, amountPaise: 5000 });
    const bill = () => money('expense', { category: 'labour', amountPaise: 700 }, { cropId: crop.id });
    const held = pay();
    const results = await f.send(
      crop.op,
      { type: 'dealer.create', data: { id: dealerId, name: 'D' } },
      pay(), held, bill(), bill(),
      money('expense', { category: 'labour', amountPaise: 701 }, { cropId: crop.id }),
    );
    assert.deepEqual(outcomes(results), ['applied', 'applied', 'applied', 'duplicate_money', 'applied', 'duplicate_money', 'applied']);
    await f.send({ type: 'money.accept', data: { id: held.data.id } });
    assert.equal((await f.all('money')).filter((m) => m.type === 'dealer_payment' && m.status === 'active').length, 2);
  });

  test('H3: the first purchase holds that kind of expense already typed on the farm', async () => {
    const { f, farmId, product } = await store();
    const crop = f.startCrop();
    const typed = money('expense', { category: 'feed', amountPaise: 1000 }, { cropId: crop.id });
    const labour = money('expense', { category: 'labour', amountPaise: 1000 }, { cropId: crop.id });
    await f.send(crop.op, typed, labour, receipt(farmId, product, 900_000));
    const status = async (id: string) => (await f.all('money')).find((m) => m.id === id)!;
    assert.deepEqual([(await status(typed.data.id)).status, (await status(typed.data.id)).reviewReason],
      ['review', 'bought_into_stock']);
    assert.equal((await status(labour.data.id)).status, 'active');

    // The owner may say it was bought outside the store, and is not asked again.
    await f.send({ type: 'money.accept', data: { id: typed.data.id } }, receipt(farmId, product, 800_000, {}, 7000));
    assert.equal((await status(typed.data.id)).status, 'active');
  });

  test('H3: the rule is per farm', async () => {
    const { f, product } = await store();
    const [otherFarm, pond] = [randomUUID(), randomUUID()];
    const crop = f.startCrop();
    const results = await f.send(
      { type: 'farm.create', data: { id: otherFarm, name: 'Second' } },
      { type: 'pond.create', data: { id: pond, farmId: otherFarm, name: 'P', areaM2: 1000 } },
      receipt(otherFarm, product, 900_000),
      crop.op,
      money('expense', { category: 'feed', amountPaise: 1 }, { cropId: crop.id }),
    );
    assert.deepEqual(outcomes(results), Array(5).fill('applied'));
  });

  test('H4: a closed crop keeps its stock cost until the owner updates it', async () => {
    const { f, farmId, product } = await store();
    const crop = f.startCrop();
    const first = receipt(farmId, product, 800_000);
    const use = f.record(crop.id, 'feed', { mealNo: 1, quantityG: 150_000, productId: product });
    await f.send(crop.op, first, use, { type: 'crop.close', data: { cropId: crop.id } });
    const frozen = async () => (await f.all('crop'))[0]!.frozenStock;
    // 100 kg bought at 8,000 rupees; 50 kg used without a bill.
    assert.deepEqual(await frozen(), { [use.data.id]: [800_000, 50_000] });

    const late = receipt(farmId, product, 450_000, {}, 50_000);
    const dated = { ...late, data: { ...late.data, localDate: yesterday } };
    await f.send(dated, { type: 'record.void', data: { id: first.data.id } });
    assert.deepEqual(await frozen(), { [use.data.id]: [800_000, 50_000] });

    assert.deepEqual(outcomes(await f.send({ type: 'crop.recost', data: { cropId: crop.id } })), ['applied']);
    assert.deepEqual(await frozen(), { [use.data.id]: [450_000, 100_000] });
    const running = f.startCrop();
    assert.deepEqual(
      outcomes(await f.send(running.op, { type: 'crop.recost', data: { cropId: running.id } })),
      ['applied', 'crop_not_closed'],
    );
  });
});
