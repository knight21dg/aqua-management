import assert from 'node:assert/strict';
import test from 'node:test';
import {
  attentionList,
  contactLinks,
  Change,
  costBreakdown,
  CropView,
  cropViews,
  Dataset,
  dayTasks,
  buyerDues,
  dealerDues,
  sharedCosts,
  splitPaise,
  storeWalk,
  deathAlerts,
  toCheck,
  demoChanges,
  expiringPurchases,
  farmAnswer,
  farmRollups,
  groupTotals,
  growthSeries,
  measureGroups,
  median,
  metricByKey,
  METRICS,
  pondRows,
  pondUse,
  rankAnswer,
  rankGroup,
  sideBySide,
  stockBook,
  stockTotals,
  weightOf,
  withdrawalEnds,
  toCsv,
  verdicts,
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

/** A farm with one troubled pond, one quiet pond, an empty pond and entries waiting for the owner. */
function troubled() {
  const crop = (id: string, pondId: string, status: 'stocked' | 'closed') =>
    ({ entity: 'crop', data: { id, pondId, species: 'vannamei', status, startDate: '2026-09-01', stockingDate: '2026-09-01', plCount: 1000 } }) as const;
  const pond = (id: string, farmId: string) =>
    ({ entity: 'pond', data: { id, farmId, name: id, areaM2: 4046.86 } }) as const;
  const record = (id: string, type: string, data: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
    ({ entity: 'record', data: { id, type, localDate: today, occurredAt: today, data, status: 'active', ...extra } }) as Change;
  const changes: Change[] = [
    { entity: 'farm', data: { id: 'f1', name: 'One' } },
    { entity: 'farm', data: { id: 'f2', name: 'Two' } },
    pond('bad', 'f1'),
    pond('quiet', 'f1'),
    pond('empty', 'f2'),
    crop('c-bad', 'bad', 'stocked'),
    crop('c-quiet', 'quiet', 'stocked'),
    { entity: 'product', data: { id: 'p', name: 'Feed', type: 'feed', unit: 'kg' } },
    { entity: 'dealer', data: { id: 'd1', name: 'Owed' } },
    { entity: 'dealer', data: { id: 'd2', name: 'Advance' } },
    record('water', 'water', { session: 'morning', doMgL: 2 }, { cropId: 'c-bad' }),
    // Used, never bought.
    record('used', 'feed', { mealNo: 1, quantityG: 5000, productId: 'p' }, { cropId: 'c-bad' }),
    // An expired batch of another farm.
    record('old', 'receipt', { productId: 'p', quantity: 1000, expiryDate: '2026-01-01' }, { farmId: 'f2' }),
    // A held harvest and its price are one matter.
    record('held', 'harvest', {}, { cropId: 'c-quiet', status: 'review', reviewReason: 'duplicate' }),
    { entity: 'money', data: { id: 'price', recordId: 'held', cropId: 'c-quiet', type: 'harvest_money', localDate: today, occurredAt: today, data: {}, status: 'review' } },
    // A dealer payment belongs to the company.
    { entity: 'money', data: { id: 'pay-held', type: 'dealer_payment', localDate: today, occurredAt: today, data: { dealerId: 'd1', amountPaise: 5 }, status: 'review' } },
    { entity: 'money', data: { id: 'buy', type: 'purchase', localDate: today, occurredAt: today, data: { dealerId: 'd1', payment: 'credit', totalPaise: 900 }, status: 'active' } },
    { entity: 'money', data: { id: 'pay', type: 'dealer_payment', localDate: today, occurredAt: today, data: { dealerId: 'd2', amountPaise: 100 }, status: 'active' } },
  ];
  const d = new Dataset(changes);
  const book = stockBook(d);
  return { d, book, all: cropViews(d, book, today) };
}

test('an opening balance is part of what is owed, whichever way it is signed', () => {
  const party = (id: string, name: string, openingBalancePaise: number) =>
    ({ entity: 'party', data: { id, kind: 'dealer', name, openingBalancePaise, hidden: false } }) as Change;
  const changes: Change[] = [
    { entity: 'dealer', data: { id: 'o', name: 'Owes us' } },
    { entity: 'dealer', data: { id: 'w', name: 'We owe' } },
    party('o', 'Owes us', -300),
    party('w', 'We owe', 1000),
    { entity: 'money', data: { id: 'pay', type: 'dealer_payment', localDate: today, occurredAt: today, data: { dealerId: 'w', amountPaise: 400 }, status: 'active' } },
  ];
  const d = new Dataset(changes);
  assert.equal(d.parties.length, 2);
  assert.deepEqual(dealerDues(d).dealers.map((x) => [x.dealer.id, x.paise]), [['w', 600], ['o', -300]]);
  assert.equal(dealerDues(d).netPaise, 300);
});

test('stock used from a delivery with no price yet leaves the cost incomplete', () => {
  const receipt = (id: string, quantity: number, localDate: string) =>
    ({ entity: 'record', data: { id, type: 'receipt', farmId: 'f', localDate, occurredAt: localDate, data: { productId: 'p', quantity }, status: 'active' } }) as Change;
  const changes: Change[] = [
    { entity: 'pond', data: { id: 'pond', farmId: 'f', name: 'P', areaM2: 1 } },
    { entity: 'crop', data: { id: 'c', pondId: 'pond', species: 'vannamei', status: 'stocked', startDate: today } },
    receipt('priced', 1000, '2026-01-01'),
    receipt('waiting', 1000, '2026-01-02'),
    { entity: 'money', data: { id: 'm', recordId: 'priced', type: 'purchase', localDate: today, occurredAt: today, data: { totalPaise: 500 }, status: 'active' } },
    { entity: 'record', data: { id: 'use', cropId: 'c', type: 'issue', localDate: today, occurredAt: today, data: { productId: 'p', quantity: 1500 }, status: 'active' } },
  ];
  const book = stockBook(new Dataset(changes));
  assert.deepEqual(book.uses.get('use'), { costPaise: 500, shortQuantity: 500 });
  assert.deepEqual([book.lines[0]!.quantity, book.lines[0]!.shortQuantity], [500, 0]);
});

test('tasks: due, late, done and done late follow from the schedule and the entries', () => {
  const plan = (id: string, type: string, slot: string, time: string, needsCheck = false) =>
    ({ entity: 'plan', data: { id, pondId: 'pond', type, slot, time, graceMinutes: 30, needsCheck } }) as Change;
  const at = (h: number, m = 0) => new Date(2026, 11, 1, h, m);
  const entry = (id: string, type: string, data: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
    ({ entity: 'record', data: { id, cropId: 'c', type, localDate: today, occurredAt: at(6, 15).toISOString(), data, status: 'active', createdBy: 'worker', ...extra } }) as Change;
  const data = new Dataset([
    { entity: 'pond', data: { id: 'pond', farmId: 'f', name: 'P', areaM2: 1 } },
    { entity: 'crop', data: { id: 'c', pondId: 'pond', species: 'vannamei', status: 'stocked', startDate: today } },
    plan('feed1', 'feed', '1', '06:00', true),
    plan('feed2', 'feed', '2', '07:00'),
    plan('water', 'water', 'morning', '05:00'),
    plan('dead', 'mortality', '', '18:00'),
    entry('a', 'feed', { mealNo: 1 }),
    entry('b', 'water', { session: 'morning' }),
    entry('refused', 'feed', { mealNo: 2 }, { status: 'void', reviewReason: 'rejected: wrong pond' }),
    entry('why', 'delay', { planId: 'feed2', reason: 'no power' }),
  ]);
  const tasks = dayTasks(data, today, at(9));
  assert.deepEqual(
    tasks.map((t) => [t.plan.id, t.state]),
    [['water', 'doneLate'], ['feed1', 'done'], ['feed2', 'late'], ['dead', 'due']],
  );
  assert.deepEqual([tasks[2]!.refused, tasks[2]!.delayReason], ['wrong pond', 'no power']);
  assert.deepEqual(toCheck(tasks, 'supervisor').map((t) => t.record!.id), ['a']);
  assert.deepEqual(toCheck(tasks, 'worker'), []);
});

test('attention: most pressing first, one row for each matter', () => {
  const { d, all } = troubled();
  const list = attentionList(d, all, today);
  assert.deepEqual(
    list.map((i) => [i.priority, i.kind, i.pondId]),
    [
      ['urgent', 'water', 'bad'],
      ['important', 'review', 'quiet'],
      ['important', 'review', null],
      ['important', 'noEntry', 'quiet'],
      ['important', 'expiry', null],
      ['check', 'unbought', 'bad'],
    ],
  );
  const held = list[1]!;
  assert.equal(held.kind === 'review' && held.reason, 'duplicate');
});

test('attention: a chosen farm keeps its own matters and those of the whole company', () => {
  const { d, all } = troubled();
  assert.deepEqual(attentionList(d, all, today, 'f2').map((i) => i.kind), ['review', 'expiry']);
  assert.ok(attentionList(d, all, today, 'f1').every((i) => i.kind !== 'expiry'));
});

test('attention: a closed crop whose stock cost has moved is listed', () => {
  const v = view('done', { stockCostPaise: 100, stockCostNowPaise: 140 });
  const items = attentionList(new Dataset([]), [v], today);
  assert.deepEqual(items.map((i) => [i.priority, i.kind]), [['check', 'stockCost']]);
});

test('pond states: the most pressing word; empty ponds are listed too', () => {
  const { d, all } = troubled();
  assert.deepEqual(
    pondRows(d, all, today).map((r) => [r.pond.id, r.state]).sort(),
    [['bad', 'danger'], ['empty', 'idle'], ['quiet', 'noEntry']],
  );
  assert.equal(pondRows(d, all, today, 'f2').length, 1);
});

test('dealer dues: money paid in advance is shown apart and taken off', () => {
  const dues = dealerDues(troubled().d);
  assert.deepEqual([dues.netPaise, dues.advancePaise, dues.owedTo], [800, 100, 1]);
});

test('store totals follow the chosen farm', () => {
  const { d, book } = troubled();
  assert.deepEqual(stockTotals(d, book, today, 'f1'), {
    valuePaise: 0, linesInStore: 0, productsInStore: 0, linesShort: 1, low: 0, expired: 0, expiringSoon: 0,
  });
  assert.equal(stockTotals(d, book, today, 'f2').expired, 1);
});

test('group totals: missing is not zero, ratios are weighted, stages are not mixed', () => {
  const t = groupTotals([
    view('big', { feedG: 1_500_000, harvestedG: 1_000_000, fcr: 1.5, costPaise: 100, revenuePaise: 400, profitPaise: 300 }),
    view('small', { feedG: 100_000, harvestedG: 100_000, fcr: 1, costPaise: 100, revenuePaise: 200, profitPaise: 100 }),
    view('none', { feedG: 0, harvestedG: 0, fcr: null, costPaise: 0, revenuePaise: 0, profitPaise: null }),
  ]);
  assert.deepEqual(t.profitPaise, { value: 400, counted: 2, of: 3 });
  assert.deepEqual(t.costPaise, { value: 200, counted: 2, of: 3 });
  assert.deepEqual(t.fcr, { value: 1.4545, counted: 2, of: 3 });
  assert.equal(groupTotals([]).profitPaise.value, null);
  assert.throws(() => groupTotals([running[0]!, closed[0]!]), RangeError);
});

test('a ranking answered in words: leaders, laggards and what was left out', () => {
  const group = [
    view('a', { costPerKgPaise: 300, costPaise: 1 }),
    view('b', { costPerKgPaise: 250, costPaise: 1 }),
    view('none', { costPerKgPaise: null, costPaise: 1 }),
    view('short', { costPerKgPaise: 10, costPaise: 1, costIncomplete: true }),
  ];
  const answer = rankAnswer('costPerKg', rankGroup(group, 'costPerKg'));
  assert.deepEqual(answer.first.map((r) => r.view.crop.id), ['b']);
  assert.deepEqual(answer.last.map((r) => r.view.crop.id), ['a']);
  assert.deepEqual([answer.counted, answer.missing, answer.unreliable, answer.level], [2, 1, 1, false]);
});

test('verdicts name the measures a crop does better and worse on', () => {
  const rows = sideBySide(
    [view('base', { fcr: 1.5, feedG: 1, abwG: 30 }), view('new', { fcr: 1.2, feedG: 1, abwG: 20 })],
    0,
  );
  const v = verdicts(rows, 1);
  assert.ok(v.better.includes('fcr'));
  assert.ok(v.worse.includes('abw'));
});

test('crop measures are grouped; those that cannot apply are not waited for', () => {
  const keys = (list: { metric: { key: string } }[]) => list.map((x) => x.metric.key);
  const open = view('run', { closed: false, roiPercent: null, biomassG: null, harvestedG: 0 });
  const [growth, , money] = measureGroups(open);
  assert.ok(keys(growth!.waiting).includes('biomass'));
  assert.ok(!keys(money!.waiting).includes('roi'));
  assert.ok(!keys(measureGroups(view('done', {}))[0]!.waiting).includes('biomass'));
});

test('farms answered in words: leader and trailer; short cost takes no part', () => {
  const rows = farmRollups([
    view('a', { harvestedG: 1000, costPaise: 500, profitPaise: 100 }, 'low'),
    view('b', { harvestedG: 1000, costPaise: 200, profitPaise: 900 }, 'high'),
    view('c', { harvestedG: 1000, costPaise: 1, profitPaise: 9999, costIncomplete: true }, 'short'),
  ]);
  const answer = farmAnswer(rows);
  assert.deepEqual([answer.profitPerAcre!.first.farm.id, answer.profitPerAcre!.last.farm.id], ['high', 'low']);
  assert.deepEqual([answer.costPerKg!.first.farm.id, answer.costPerKg!.counted, answer.unreliable], ['high', 2, 1]);
  assert.equal(farmAnswer([]).costPerKg, null);
});

test('the average of one sample', () => {
  const sample = { id: 's', type: 'sampling', localDate: today, occurredAt: today, status: 'active', data: { count: 100, totalWeightG: 2288 } };
  assert.equal(weightOf(sample), 22.88);
});

test('a harvest is warned until every medicine withdrawal period is over', () => {
  const dose = (id: string, localDate: string, withdrawalDays: number, status = 'active', cropId = 'c1'): Change => ({
    entity: 'record',
    data: { id, cropId, type: 'treatment', localDate, occurredAt: `${localDate}T06:00:00Z`, status, data: { productId: 'p', quantity: 1, withdrawalDays } },
  });
  const ends = (...changes: Change[]) => withdrawalEnds(new Dataset(changes), 'c1');
  assert.equal(ends(), null);
  assert.equal(ends(dose('a', '2026-11-20', 0)), null);
  assert.equal(ends(dose('a', '2026-11-25', 7), dose('b', '2026-11-28', 2)), '2026-12-02');
  // A removed dose and another crop's dose do not count.
  assert.equal(ends(dose('a', '2026-12-30', 5, 'void'), dose('b', '2026-12-30', 5, 'active', 'c2')), null);
  assert.equal(ends(dose('a', '2026-12-30', 5)), '2027-01-04');
});

test('only the newest crop of a pond with none running can be reopened', () => {
  const crop = (id: string, startDate: string, status: string) => ({
    entity: 'crop',
    data: { id, pondId: 'p1', species: 'vannamei', startDate, status },
  }) as unknown as Change;
  const can = (...changes: Change[]) => {
    const set = new Dataset(changes);
    return set.cropsOf('p1').filter((c) => set.canReopen(c)).map((c) => c.id);
  };
  assert.deepEqual(can(crop('a', '2026-01-01', 'closed'), crop('b', '2026-06-01', 'closed')), ['b']);
  assert.deepEqual(can(crop('a', '2026-01-01', 'closed'), crop('b', '2026-06-01', 'stocked')), []);
});

test('the open server alert is found by pond, reading and direction', () => {
  const row = {
    id: 'a1', pondId: 'p', cropId: 'c', parameter: 'doMgL', breach: 'low', severity: 'critical', value: 2.8, limit: 3,
    date: '2026-12-08', raisedAt: '2026-12-08T00:35:00Z', clearedAt: null, ackedAt: null, ackedBy: null,
  };
  const data = new Dataset([
    { entity: 'alert', data: { ...row, id: 'old', clearedAt: '2026-12-07T00:00:00Z' } },
    { entity: 'alert', data: row },
  ]);
  assert.equal(data.openAlert({ pondId: 'p', parameter: 'doMgL', breach: 'low' })?.id, 'a1');
  assert.equal(data.openAlert({ pondId: 'p', parameter: 'ph', breach: 'low' }), undefined);
});

test('call and WhatsApp links are made only for a stored mobile number', () => {
  assert.deepEqual(contactLinks('+919876543210'), { call: 'tel:+919876543210', whatsapp: 'https://wa.me/919876543210' });
  assert.equal(contactLinks('+919876543210', 'Due ₹5 & more\nThanks')!.whatsapp, 'https://wa.me/919876543210?text=Due%20%E2%82%B95%20%26%20more%0AThanks');
  for (const bad of [undefined, null, '', '9876543210', '+915876543210', '+9198765432100', '+91 98765 43210'])
    assert.equal(contactLinks(bad), null, String(bad));
});

/** One stocked pond of 100,000 with the given deaths, by date. */
const losses = (...days: [string, number][]) =>
  new Dataset([
    { entity: 'farm', data: { id: 'f', name: 'f' } },
    { entity: 'pond', data: { id: 'p', farmId: 'f', name: 'p', areaM2: 4000 } },
    { entity: 'crop', data: { id: 'c', pondId: 'p', species: 'vannamei', status: 'stocked', startDate: '2026-11-01', stockingDate: '2026-11-01', plCount: 100_000 } },
    ...days.map(([localDate, count], i) => ({
      entity: 'record',
      data: { id: `m${i}`, cropId: 'c', type: 'mortality', localDate, occurredAt: `${localDate}T06:00:00Z`, status: 'active', data: { count } },
    })),
  ] as Change[]);
const severity = (...days: [string, number][]) => deathAlerts(losses(...days), today).map((a) => a.severity);

test('deaths: a heavy day raises an alert, an ordinary one does not', () => {
  assert.deepEqual(severity(['2026-11-30', 0], [today, 400]), []);
  assert.deepEqual(severity(['2026-11-30', 0], [today, 600]), ['warning']);
  assert.deepEqual(severity(['2026-11-30', 0], [today, 1_000]), ['critical']);
  assert.deepEqual(severity(['2026-11-30', 0], [today, 300], [today, 300]), ['warning'], 'two counts of one day are added');
});

test('deaths: a count covers the days since the last, up to three; a good day does not hide yesterday', () => {
  assert.deepEqual(severity(['2026-11-29', 0], [today, 900]), [], 'two days of 0.45%');
  assert.deepEqual(severity(['2026-11-02', 0], [today, 1_600]), ['warning'], 'a month without a count still counts as three days');
  assert.deepEqual(severity(['2026-11-29', 0], ['2026-11-30', 1_200], [today, 0]), ['critical']);
  assert.deepEqual(severity(['2026-11-28', 0], ['2026-11-29', 5_000], [today, 0]), [], 'older than yesterday');
  const [alert] = attentionList(losses(['2026-11-30', 0], [today, 1_200]), [], today).filter((i) => i.kind === 'deaths');
  assert.deepEqual([alert!.priority, alert!.pondId, alert!.cropId], ['urgent', 'p', 'c']);
});

test('a split adds up to the paisa and follows the weights', () => {
  assert.deepEqual(splitPaise(100, [1, 1, 1]), [34, 33, 33]);
  assert.deepEqual(splitPaise(1000, [1000, 2000]), [333, 667]);
  assert.deepEqual(splitPaise(5, [1, 0]), [5, 0]);
  assert.deepEqual(splitPaise(5, [0, 0]), [0, 0]);
  for (const total of [1, 99_999, 1_000_000_000_000]) {
    const shares = splitPaise(total, [4046.86, 6070.29, 8093.72, 0.01, 999_999.99]);
    assert.equal(shares.reduce((a, b) => a + b, 0), total);
    assert.ok(shares.every((s) => Number.isInteger(s) && s >= 0));
  }
});

test('the sample farm shows what its buyer owes and a shared bill', () => {
  const { buyers, owedPaise } = buyerDues(data);
  assert.equal(buyers.length, 1);
  // Half of the last harvest and the opening balance.
  assert.ok(owedPaise > 2_500_000 && Number.isInteger(owedPaise));
  assert.deepEqual(sharedCosts(data).map((b) => [b.paise, b.shares.length]), [[9_000_000, 5]]);
});

test('a count sets the stock; its loss is no pond\'s cost, and what is extra has no bill', () => {
  const got = storeWalk([
    { id: 'buy', kind: 'in', quantity: 100, paise: 1000 },
    { id: 'use', kind: 'out', quantity: 20 },
    { id: 'less', kind: 'count', quantity: 70 },
    { id: 'more', kind: 'count', quantity: 75 },
    { id: 'same', kind: 'count', quantity: 75 },
    { id: 'late', kind: 'out', quantity: 72 },
  ]);
  assert.deepEqual(got.counts.get('less'), { difference: -10, lossPaise: 100 });
  assert.deepEqual(got.counts.get('more'), { difference: 5, lossPaise: 0 });
  assert.deepEqual(got.counts.get('same'), { difference: 0, lossPaise: 0 });
  assert.deepEqual(got.uses.get('use'), { costPaise: 200, shortQuantity: 0 });
  assert.deepEqual(got.uses.get('late'), { costPaise: 700, shortQuantity: 2 });
  assert.equal(got.quantity, 3);
});

test('a count settles stock used without a bill, and a bill found later changes only the difference', () => {
  const used = { id: 'use', kind: 'out', quantity: 30 } as const;
  const count = { id: 'count', kind: 'count', quantity: 10 } as const;
  const before = storeWalk([used, count]);
  assert.deepEqual([before.quantity, before.shortQuantity, before.counts.get('count')!.difference], [10, 0, 40]);
  const after = storeWalk([{ id: 'buy', kind: 'in', quantity: 40, paise: 400 }, used, count]);
  assert.deepEqual([after.quantity, after.valuePaise, after.counts.get('count')!.difference], [10, 100, 0]);
  assert.deepEqual(after.uses.get('use'), { costPaise: 300, shortQuantity: 0 });
});
