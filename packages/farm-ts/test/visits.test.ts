import assert from 'node:assert/strict';
import test from 'node:test';
import { visitDates, visitDays, VisitPlan, visitsOver } from '../src';

const plan = (extra: Partial<VisitPlan> = {}): VisitPlan => ({
  id: 'v1', pondId: 'p1', reason: 'Low oxygen', personId: 'u1', startDate: '2026-12-30', days: 5, every: 2, status: 'open', done: [], ...extra,
});
const visit = (date: string) => ({ date, found: 'ok', doneAt: `${date}T05:00:00Z`, doneBy: 'u1' });

/** The same cases are in apps/mobile/test/farm_test.dart. */
test('a plan asks for its days and says what became of each', () => {
  assert.deepEqual(visitDates(plan()), ['2026-12-30', '2027-01-01', '2027-01-03']);
  assert.deepEqual(visitDates(plan({ days: 1, every: 7 })), ['2026-12-30']);
  const states = (p: VisitPlan, today: string) => visitDays(p, today).map((d) => d.state).join(' ');
  assert.equal(states(plan(), '2026-12-30'), 'today planned planned');
  assert.equal(states(plan({ done: [visit('2027-01-01')] }), '2027-01-02'), 'missed done planned');
  assert.equal(states(plan({ status: 'solved', closedOn: '2027-01-01', done: [visit('2027-01-01')] }), '2027-01-05'), 'missed done');
  assert.equal(visitsOver(plan(), '2027-01-03'), false);
  assert.equal(visitsOver(plan({ done: [visit('2027-01-03')] }), '2027-01-03'), true);
  assert.equal(visitsOver(plan(), '2027-01-04'), true);
  assert.equal(visitsOver(plan({ status: 'solved', closedOn: '2027-01-04' }), '2027-01-04'), false);
});
