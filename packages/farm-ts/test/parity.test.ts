import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { cropViews, Dataset, buyerBalance, dealerBalance, lowStock, pondsMissingEntry, stockBook, waterAlerts } from '../src';

// The same file is run by apps/mobile/test/parity_test.dart.
const fixture = JSON.parse(
  readFileSync(join(__dirname, '../../../calc-spec/crop-fixtures.json'), 'utf8'),
);
const data = new Dataset(fixture.changes);
const stock = stockBook(data);
const { expected, today } = fixture;

test('crop figures match the shared fixture', () => {
  const views = cropViews(data, stock, today);
  assert.equal(views.length, Object.keys(expected.crops).length);
  for (const view of views) {
    const want = expected.crops[view.crop.id];
    const got = Object.fromEntries(Object.keys(want).map((k) => [k, view.summary[k as keyof typeof view.summary]]));
    assert.deepEqual(got, want, view.crop.id);
  }
});

test('stock, dealer balance, alerts and missing entries match', () => {
  const lines = [...stock.lines].sort((a, b) => a.productId.localeCompare(b.productId));
  assert.deepEqual(lines, expected.stock);
  const counts = [...stock.counts].map(([id, c]) => [id, [c.difference, c.lossPaise]]);
  assert.deepEqual(Object.fromEntries(counts), expected.stockCounts);
  assert.deepEqual(lowStock(data, stock, today).map((l) => [l.productId, l.daysLeft]).sort(), expected.lowStock);
  for (const [id, balance] of Object.entries(expected.dealerBalances)) assert.equal(dealerBalance(data, id), balance);
  for (const [id, balance] of Object.entries(expected.buyerBalances)) assert.equal(buyerBalance(data, id), balance);
  assert.deepEqual(waterAlerts(data, today), expected.alerts);
  assert.deepEqual(pondsMissingEntry(data, today).map((m) => m.pond.id), expected.missingEntry);
});
