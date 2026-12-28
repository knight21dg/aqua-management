import assert from 'node:assert/strict';
import test from 'node:test';
import { cropReport, cropViews, Dataset, demoChanges, pricesMissing, stockBook } from '../src';

const crop = { id: 'c', pondId: 'p', species: 'vannamei', status: 'closed', startDate: '2026-05-01', stockingDate: '2026-05-01' } as const;
const product = (id: string, name: string, type: string, ingredients: string | null = null) => ({ entity: 'product', data: { id, name, type, unit: 'kg', ingredients } });
const base = [
  { entity: 'farm', data: { id: 'f', name: 'F' } },
  { entity: 'pond', data: { id: 'p', farmId: 'f', name: 'P', areaM2: 1000 } },
  { entity: 'crop', data: crop },
  { entity: 'party', data: { id: 'b', kind: 'buyer', name: 'Ravi Exports', openingBalancePaise: 0, hidden: false } },
  product('feed', 'Grower', 'feed'),
  product('zeo', 'Zeolite', 'mineral'),
  product('cure', 'Aqua Cure', 'medicine'),
  product('bad', 'Pond Plus', 'medicine', 'Chloramphenicol 10%'),
];
const row = (entity: 'record' | 'money', id: string, type: string, localDate: string, data: object, more: object = {}) => ({
  entity,
  data: { id, cropId: 'c', type, localDate, occurredAt: `${localDate}T06:00:00.000Z`, data, status: 'active', ...more },
});
const reportOf = (...rows: object[]) => cropReport(new Dataset([...base, ...rows] as any), crop);

test('harvests carry their price and buyer, and a missing price is said', () => {
  const r = reportOf(
    row('record', 'h1', 'harvest', '2026-07-01', { weightG: 100_000, countPerKg: 50, final: false, buyer: 'Typed name' }),
    row('money', 'm1', 'harvest_money', '2026-07-01', { pricePerKgPaise: 30_000, deductionsPaise: 50_000, buyerId: 'b' }, { recordId: 'h1' }),
    row('record', 'h2', 'harvest', '2026-08-01', { weightG: 200_000, countPerKg: 40, final: true, buyer: 'Typed name' }),
  );
  assert.deepEqual(
    r.harvests.map((h) => [h.date, h.buyer, h.salePaise, h.final]),
    [['2026-07-01', 'Ravi Exports', 2_950_000, false], ['2026-08-01', 'Typed name', null, true]],
  );
  assert.equal(pricesMissing(r), true);
  assert.equal(pricesMissing(reportOf()), false);
});

test('medicines are marked, and a harvest inside the waiting time is shown', () => {
  const r = reportOf(
    row('record', 't1', 'treatment', '2026-06-01', { productId: 'cure', quantity: 1000, withdrawalDays: 30, reason: 'White gut' }),
    row('record', 't2', 'treatment', '2026-06-02', { productId: 'zeo', quantity: 5000, withdrawalDays: 0 }),
    row('record', 'i1', 'issue', '2026-06-03', { productId: 'bad', quantity: 500 }),
    row('record', 'i2', 'issue', '2026-06-04', { productId: 'feed', quantity: 9000 }),
    row('record', 't3', 'treatment', '2026-07-10', { productId: 'cure', quantity: 1000, withdrawalDays: 5 }),
    row('record', 'h', 'harvest', '2026-06-30', { weightG: 1000, countPerKg: 50, final: true }),
  );
  assert.deepEqual(
    r.medicines.map((m) => [m.id, m.banned, m.unknown, m.freeFrom, m.early]),
    [
      ['t1', null, true, '2026-07-01', true],
      ['t2', null, false, null, false],
      ['i1', 'Chloramphenicol', false, null, false],
      // Given after the harvest, so that harvest was not early.
      ['t3', null, true, '2026-07-15', false],
    ],
  );
  assert.equal(r.medicines[0]!.reason, 'White gut');
});

test('a harvest on the first allowed day is not early', () => {
  const r = reportOf(
    row('record', 't', 'treatment', '2026-06-01', { productId: 'cure', quantity: 1, withdrawalDays: 10 }),
    row('record', 'h', 'harvest', '2026-06-11', { weightG: 1000, countPerKg: 50, final: true }),
  );
  assert.equal(r.medicines[0]!.early, false);
});

test('feeds, water and deaths are added up; held entries are only counted', () => {
  const r = reportOf(
    row('record', 'f1', 'feed', '2026-05-02', { mealNo: 1, quantityG: 1000 }),
    row('record', 'f2', 'feed', '2026-05-03', { mealNo: 1, quantityG: 5000, productId: 'feed' }),
    row('record', 'f3', 'feed', '2026-05-04', { mealNo: 1, quantityG: 2000, brand: 'Grower' }),
    row('record', 'w1', 'water', '2026-05-02', { session: 'morning', doMgL: 2.5, ph: 8 }),
    row('record', 'w2', 'water', '2026-05-03', { session: 'morning', doMgL: 6, salinityPpt: 0 }),
    row('record', 'd1', 'mortality', '2026-05-03', { count: 20 }),
    row('record', 'd2', 'mortality', '2026-05-04', { count: 5 }),
    row('record', 'x1', 'mortality', '2026-05-05', { count: 900 }, { status: 'review' }),
    row('record', 'x2', 'mortality', '2026-05-06', { count: 900 }, { status: 'void' }),
    row('record', 'x3', 'mortality', '2026-05-07', { count: 900 }, { status: 'review', cropId: 'other' }),
  );
  assert.deepEqual(r.feeds, [{ name: 'Grower', quantityG: 7000 }, { name: null, quantityG: 1000 }]);
  assert.deepEqual(r.water, [
    { parameter: 'doMgL', low: 2.5, high: 6, readings: 2, outside: 1, min: 4, max: null },
    { parameter: 'ph', low: 8, high: 8, readings: 1, outside: 0, min: 7.5, max: 8.5 },
    { parameter: 'salinityPpt', low: 0, high: 0, readings: 1, outside: 0, min: null, max: null },
  ]);
  assert.equal(r.deaths, 25);
  assert.equal(r.held, 1);
});

test('the report adds up to the crop figures, on every crop of the sample farm', () => {
  const today = '2026-12-28';
  const data = new Dataset(demoChanges(today));
  const views = cropViews(data, stockBook(data), today);
  assert.ok(views.length > 10);
  for (const { crop: c, summary } of views) {
    const r = cropReport(data, c);
    const add = (list: number[]) => list.reduce((a, b) => a + b, 0);
    assert.equal(add(r.harvests.map((h) => h.salePaise ?? 0)), summary.revenuePaise);
    assert.equal(add(r.harvests.map((h) => h.weightG)), summary.harvestedG);
    assert.equal(add(r.feeds.map((f) => f.quantityG)), summary.feedG);
  }
});
