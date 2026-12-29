import assert from 'node:assert/strict';
import test from 'node:test';
import { addMonths, Change, Dataset, monthReport } from '../src';

const row = (id: string, cropId: string, type: string, localDate: string, data: object, status = 'active') => ({
  entity: 'record',
  data: { id, cropId, type, localDate, occurredAt: `${localDate}T06:00:00.000Z`, data, status },
});

test('a month adds up each pond over all its crops, and only that month', () => {
  const data = new Dataset([
    { entity: 'farm', data: { id: 'f', name: 'F' } },
    ...['p1', 'p2', 'p3'].map((id) => ({ entity: 'pond', data: { id, farmId: 'f', name: id, areaM2: 1000 } })),
    { entity: 'crop', data: { id: 'old', pondId: 'p1', species: 'vannamei', status: 'closed', startDate: '2026-08-01' } },
    { entity: 'crop', data: { id: 'new', pondId: 'p1', species: 'vannamei', status: 'stocked', startDate: '2026-11-10' } },
    { entity: 'crop', data: { id: 'two', pondId: 'p2', species: 'vannamei', status: 'stocked', startDate: '2026-11-01' } },
    row('1', 'old', 'harvest', '2026-11-02', { weightG: 900_000, countPerKg: 40 }),
    row('2', 'new', 'feed', '2026-11-30', { quantityG: 2500 }),
    row('3', 'new', 'feed', '2026-12-01', { quantityG: 9000 }),
    row('4', 'new', 'feed', '2026-11-12', { quantityG: 700 }, 'void'),
    row('5', 'new', 'sampling', '2026-11-28', { count: 10, totalWeightG: 60 }),
    row('6', 'new', 'sampling', '2026-11-20', { count: 10, totalWeightG: 40 }),
    row('7', 'two', 'mortality', '2026-11-05', { count: 12 }),
    row('8', 'two', 'water', '2026-11-05', { ph: 8 }),
  ] as unknown as Change[]);
  const { rows, total } = monthReport(data, '2026-11');
  assert.deepEqual(rows.map((r) => [r.pond.id, r.feedG, r.deaths, r.waterReadings, r.harvestedG, r.weightG]), [
    ['p1', 2500, 0, 0, 900_000, 6],
    ['p2', 0, 12, 1, 0, null],
  ]);
  assert.deepEqual(total, { feedG: 2500, deaths: 12, waterReadings: 1, harvestedG: 900_000 });
  assert.equal(monthReport(data, '2026-11', 'other').rows.length, 0);
  assert.deepEqual([addMonths('2026-01', -1), addMonths('2026-12', 1)], ['2025-12', '2027-01']);
});
