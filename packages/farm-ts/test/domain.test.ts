import assert from 'node:assert/strict';
import test from 'node:test';
import {
  Change,
  costBreakdown,
  CropView,
  cropViews,
  Dataset,
  demoChanges,
  expiringPurchases,
  farmRollups,
  growthSeries,
  median,
  metricByKey,
  METRICS,
  pondUse,
  rankGroup,
  sideBySide,
  stockBook,
  toCsv,
  waterAlerts,
} from '../src';

const today = '2026-12-01';
const data = new Dataset(demoChanges(today));
const stock = stockBook(data);
const views = cropViews(data, stock, today);
const running = views.filter((v) => !v.summary.closed);
const closed = views.filter((v) => v.summary.closed);

/** A view with only what a test sets. */
function view(id: string, summary: Partial<CropView['summary']>, farm = 'f', acres = 1): CropView {
  return {
    crop: { id, pondId: id, species: 'vannamei', status: 'closed', startDate: today },
    pond: { id, farmId: farm, name: id, areaM2: 4046.86 * acres },
    farm: { id: farm, name: farm },
    days: 100,
    summary: {
      ...closed[0]!.summary,
      closed: true,
      costIncomplete: false,
      biomassG: null,
      ...summary,
    },
  };
}

test('the median ignores one extreme value', () => {
  assert.equal(median([1, 2, 100]), 2);
  assert.equal(median([1, 3]), 2);
  assert.equal(median([]), null);
});

test('estimates and final results are never ranked or added together', () => {
  const mixed = [running[0]!, closed[0]!];
  assert.throws(() => rankGroup(mixed, 'fcr'), RangeError);
  assert.throws(() => farmRollups(mixed), RangeError);
});

test('ranking: best follows the direction; missing and unreliable take no part', () => {
  const group = [
    view('a', { costPerKgPaise: 300, costPaise: 1 }),
    view('b', { costPerKgPaise: 250, costPaise: 1 }),
    view('none', { costPerKgPaise: null, costPaise: 1 }),
    view('short', { costPerKgPaise: 10, costPaise: 1, costIncomplete: true }),
  ];
  const result = rankGroup(group, 'costPerKg');
  assert.equal(result.median, 275);
  assert.deepEqual(
    result.rows.map((r) => [r.view.crop.id, r.standing, r.fromMedian]),
    [
      ['short', null, null],
      ['b', 'best', -25],
      ['a', 'worst', 25],
      ['none', null, null],
    ],
  );
});

test('equal values and size measures have no best or worst', () => {
  const same = [view('a', { fcr: 1.2, feedG: 1 }), view('b', { fcr: 1.2, feedG: 1 })];
  assert.deepEqual(rankGroup(same, 'fcr').rows.map((r) => r.standing), [null, null]);
  const sizes = [view('a', { costPaise: 1 }), view('b', { costPaise: 9 })];
  const ranked = rankGroup(sizes, 'cost').rows;
  assert.deepEqual(ranked.map((r) => [r.view.crop.id, r.standing]), [['b', null], ['a', null]]);
});

test('no feed entered is missing, not a perfect feed ratio', () => {
  assert.equal(metricByKey('fcr').value(view('a', { fcr: 0, feedG: 0 })), null);
});

test('side by side: change, percentage and verdict against the baseline', () => {
  const rows = sideBySide(
    [view('base', { fcr: 1.5, feedG: 1, profitPaise: -100 }), view('new', { fcr: 1.2, feedG: 1, profitPaise: 50 })],
    0,
  );
  const cell = (key: string) => rows.find((r) => r.metric.key === key)!.cells[1]!;
  assert.ok(Math.abs(cell('fcr').change! + 0.3) < 1e-9);
  assert.ok(Math.abs(cell('fcr').changePercent! + 20) < 1e-9);
  assert.equal(cell('fcr').verdict, 'better');
  // From a loss, a percentage would mislead; the direction is still known.
  assert.equal(cell('profit').changePercent, null);
  assert.equal(cell('profit').verdict, 'better');
  assert.equal(rows[0]!.cells[0]!.change, null);
});

test('side by side gives no verdict between an estimate and a result, or on short cost', () => {
  const estimate = view('run', { closed: false, fcr: 1, feedG: 1 });
  const rows = sideBySide([view('done', { fcr: 1.4, feedG: 1, costPaise: 1, costPerKgPaise: 5 }), estimate], 0);
  const fcr = rows.find((r) => r.metric.key === 'fcr')!.cells[1]!;
  assert.equal(fcr.estimated, true);
  assert.equal(fcr.verdict, null);
});

test('farm totals are weighted, not averages of ratios', () => {
  const [farm] = farmRollups([
    view('big', { feedG: 1_500_000, harvestedG: 1_000_000, costPaise: 100, profitPaise: 300 }, 'f', 3),
    view('small', { feedG: 100_000, harvestedG: 100_000, costPaise: 100, profitPaise: 100 }, 'f', 1),
  ]);
  assert.equal(farm!.fcr, 1.4545); // the mean of 1.5 and 1.0 would be 1.25
  assert.equal(farm!.profitPerAcrePaise, 100);
  assert.equal(farm!.areaAcres, 4);
});

test('cost by category adds up to the crop cost', () => {
  for (const v of views) {
    const total = costBreakdown(data, stock, [v.crop.id]).reduce((sum, row) => sum + row.paise, 0);
    assert.equal(total, v.summary.costPaise, v.crop.id);
  }
});

test('the demo company has what every page needs', () => {
  assert.equal(data.farms.length, 2);
  assert.ok(running.length >= 5 && closed.length >= 5);
  for (const m of METRICS) {
    assert.ok(views.some((v) => m.value(v) !== null), m.key);
  }
  for (const v of views) {
    assert.ok(growthSeries(data, v).length >= 1, v.crop.id);
    assert.equal(v.summary.costIncomplete, false, v.crop.id);
  }
  // Plausible figures, so that the sample does not teach wrong ones.
  for (const v of closed) {
    assert.ok(v.summary.fcr! > 0.9 && v.summary.fcr! < 2, `fcr ${v.summary.fcr}`);
    assert.ok(v.summary.abwG === null || v.summary.abwG < 45);
  }
  assert.deepEqual(new Set(waterAlerts(data, today).map((a) => a.severity)), new Set(['critical', 'warning']));
  assert.ok(pondUse(data, stock).length > 0);
  assert.ok(expiringPurchases(data, today).length > 0);
});

test('rows the server marks superseded, void or held are not counted', () => {
  const changes: Change[] = ['superseded', 'void', 'review'].map((status, i) => ({
    entity: 'record',
    data: { id: `${i}`, cropId: 'c', type: 'feed', localDate: today, occurredAt: today, data: {}, status },
  }));
  assert.equal(new Dataset(changes).records('c').length, 0);
});

test('spreadsheet files cannot run formulas, and keep commas, quotes and negative numbers', () => {
  const csv = toCsv(['name', 'n'], [['=HYPERLINK("x")', -5], ['@a', null], ['Pond, "one"', 1.5]]);
  assert.equal(csv, 'name,n\r\n"\'=HYPERLINK(""x"")",-5\r\n\'@a,\r\n"Pond, ""one""",1.5\r\n');
});
