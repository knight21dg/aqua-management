import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import * as calc from '../src';

interface Spec {
  formulaVersion: number;
  vectors: { name: string; fn: string; args: unknown[]; value: number | null; reason?: string }[];
  fifo: ({ name: string; batches: [number, number][]; uses: number[] } & calc.FifoResult)[];
  allocations: { name: string; total: number; weights: number[]; shares: number[] | null }[];
}

const spec: Spec = JSON.parse(
  readFileSync(resolve(__dirname, '../../../calc-spec/golden-vectors.json'), 'utf8'),
);
const fns = calc as unknown as Record<string, (...args: unknown[]) => calc.CalcResult>;

test('spec and library share a formula version', () => {
  assert.equal(calc.FORMULA_VERSION, spec.formulaVersion);
});

for (const v of spec.vectors) {
  test(v.name, () => {
    const fn = fns[v.fn];
    assert.ok(fn, `missing function ${v.fn}`);
    const result = fn(...v.args);
    assert.equal(result.value, v.value);
    assert.equal(result.reason, v.reason);
  });
}

for (const a of spec.allocations) {
  test(`allocate: ${a.name}`, () => {
    assert.deepEqual(calc.allocate(a.total, a.weights), a.shares);
  });
}

for (const f of spec.fifo) {
  test(`fifo: ${f.name}`, () => {
    const { costs, short, leftQuantity, leftValue } = f;
    assert.deepEqual(calc.fifo(f.batches, f.uses), { costs, short, leftQuantity, leftValue });
  });
}

test('allocate always sums to the total', () => {
  for (let total = 0; total <= 500; total++) {
    const shares = calc.allocate(total, [7, 11, 13, 0]);
    assert.equal(shares?.reduce((x, y) => x + y, 0), total);
  }
});
