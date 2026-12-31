import assert from 'node:assert/strict';
import test from 'node:test';
import { unlikelySample } from '../src';

/** The same cases are in apps/mobile/test/farm_test.dart. */
const CASES: [number, number, string, string | null, string | null, number | null, boolean][] = [
  [36, 1, '2026-12-29', '2026-10-31', '2026-12-20', 8.4, true],
  [50, 420, '2026-12-20', '2026-10-31', '2026-12-10', 5.6, false],
  [50, 400, '2026-12-20', null, '2026-12-19', 8.4, false],
  [50, 5600, '2026-12-20', null, '2026-12-10', 5.6, true],
  [36, 1, '2026-12-29', '2026-10-31', null, null, true],
  [100, 2, '2026-11-05', '2026-10-31', null, null, false],
  [100, 1250, '2026-11-05', '2026-10-31', null, null, false],
  [1, 420, '2026-12-20', null, null, null, true],
];

test('a sample weight that is hard to believe is noticed', () => {
  for (const [count, grams, date, stockingDate, before, averageG, odd] of CASES) {
    const previous = before && averageG ? { date: before, averageG } : undefined;
    const found = unlikelySample(count, grams, date, { stockingDate, previous });
    assert.equal(found !== null, odd, `${count} = ${grams} g on ${date}`);
    if (found) assert.equal(found.previousG, averageG);
  }
});
