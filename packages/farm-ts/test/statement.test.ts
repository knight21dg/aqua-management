import assert from 'node:assert/strict';
import test from 'node:test';
import { accountBalance, Dataset, demoChanges, Party, partyStatement } from '../src';

const party = (id: string, kind: string, name: string, openingBalancePaise = 0) =>
  ({ id, kind, name, openingBalancePaise, hidden: false }) as Party;
const ravi = party('b', 'buyer', 'Ravi Exports', -10_000);
const feeds = party('d', 'dealer', 'Sri Feeds', 5_000);
const row = (entity: 'record' | 'money', id: string, type: string, localDate: string, data: object, more: object = {}) => ({
  entity,
  data: { id, type, localDate, occurredAt: `${localDate}T06:00:00.000Z`, data, status: 'active', ...more },
});
const dataOf = (...rows: object[]) =>
  new Dataset([...[ravi, feeds].map((data) => ({ entity: 'party', data })), ...rows] as any);
/** 100 kg at ₹3 a kilo less ₹50: ₹250. */
const sale = (id: string, date: string, buyer: object, typed?: string) => [
  row('record', `h${id}`, 'harvest', date, { weightG: 100_000, countPerKg: 50, buyer: typed }),
  row('money', `s${id}`, 'harvest_money', date, { pricePerKgPaise: 300, deductionsPaise: 5_000, ...buyer }, { recordId: `h${id}` }),
];
const paid = (id: string, date: string, amountPaise: number, more: object = {}) =>
  row('money', id, 'buyer_payment', date, { buyerId: 'b', amountPaise }, more);

test('a buyer’s statement carries the balance down line by line', () => {
  const data = dataOf(...sale('1', '2026-05-01', { buyerId: 'b' }), paid('p1', '2026-05-10', 20_000), ...sale('2', '2026-06-01', { buyerId: 'b' }), paid('p2', '2026-06-05', 60_000));
  const s = partyStatement(data, ravi)!;
  assert.equal(s.openingPaise, 10_000);
  assert.deepEqual(
    s.lines.map((l) => [l.kind, l.billPaise, l.paidPaise, l.balancePaise]),
    [['sale', 25_000, 0, 35_000], ['payment', 0, 20_000, 15_000], ['sale', 25_000, 0, 40_000], ['payment', 0, 60_000, -20_000]],
  );
  assert.equal(s.lines[0]!.goods!.id, 'h1');
  assert.equal(s.closingPaise, accountBalance(data, ravi));
});

test('earlier entries become the opening balance, and later ones are left out', () => {
  const data = dataOf(...sale('1', '2026-05-01', { buyerId: 'b' }), paid('p1', '2026-05-31', 5_000), ...sale('2', '2026-06-01', { buyerId: 'b' }), paid('p2', '2026-06-30', 1_000), paid('p3', '2026-07-01', 9_000));
  const s = partyStatement(data, ravi, '2026-06-01', '2026-06-30')!;
  assert.deepEqual([s.openingPaise, s.billedPaise, s.paidPaise, s.closingPaise], [30_000, 25_000, 1_000, 54_000]);
  // The first and last day both count.
  assert.deepEqual(s.lines.map((l) => l.id), ['s2', 'p2']);
  const none = partyStatement(data, ravi, '2026-08-01')!;
  assert.deepEqual([none.lines.length, none.openingPaise, none.closingPaise], [0, 45_000, 45_000]);
});

test('a dealer’s statement has credit purchases and payments, not cash ones', () => {
  const buy = (id: string, date: string, totalPaise: number, payment: string, more: object = {}) =>
    row('money', id, 'purchase', date, { totalPaise, payment, dealerId: 'd' }, { recordId: `r${id}`, ...more });
  const data = dataOf(
    row('record', 'r1', 'receipt', '2026-05-01', { productId: 'x', quantity: 1000 }),
    buy('1', '2026-05-01', 40_000, 'credit'),
    buy('2', '2026-05-02', 9_000, 'cash'),
    row('money', 'p', 'dealer_payment', '2026-05-03', { dealerId: 'd', amountPaise: 15_000 }),
    buy('3', '2026-05-04', 1_000, 'credit', { status: 'review' }),
    buy('4', '2026-05-04', 1_000, 'cash', { status: 'review' }),
  );
  const s = partyStatement(data, feeds)!;
  assert.deepEqual([s.side, s.openingPaise, s.billedPaise, s.paidPaise, s.closingPaise, s.held], ['dealer', 5_000, 40_000, 15_000, 30_000, 1]);
  assert.equal(s.lines[0]!.goods!.id, 'r1');
  assert.equal(s.closingPaise, accountBalance(data, feeds));
});

test('what a statement leaves out is counted, and other parties are never in it', () => {
  const data = dataOf(
    ...sale('1', '2026-05-01', {}, ' ravi  exports'),
    ...sale('2', '2026-05-02', {}, 'Someone else'),
    ...sale('3', '2026-05-03', { buyerId: 'other' }, 'Ravi Exports'),
    paid('p1', '2026-05-04', 1_000, { status: 'review' }),
    paid('p2', '2026-05-05', 1_000, { status: 'superseded' }),
  );
  const s = partyStatement(data, ravi)!;
  assert.deepEqual([s.lines.length, s.closingPaise, s.unnamed, s.held], [0, 10_000, 1, 1]);
  assert.equal(partyStatement(data, party('l', 'lab', 'Lab')), null);
  assert.equal(accountBalance(data, party('l', 'lab', 'Lab')), null);
});

test('the sample farm’s statements end at the balance its lists show', () => {
  const data = new Dataset(demoChanges('2026-12-01'));
  for (const p of data.parties) {
    const s = partyStatement(data, p);
    if (!s) continue;
    assert.ok(s.lines.length > 0, p.name);
    assert.equal(s.closingPaise, accountBalance(data, p));
    assert.equal(s.openingPaise + s.billedPaise - s.paidPaise, s.closingPaise);
  }
});
