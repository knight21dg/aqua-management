import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { attentionList, BANNED, bannedIn, contentsMissing, Dataset, residueRisk } from '../src';

// The same file is run by apps/mobile/test/medicine_test.dart.
const spec = JSON.parse(readFileSync(join(__dirname, '../../../calc-spec/banned-medicines.json'), 'utf8'));

test('the list is the one in the shared file', () => {
  assert.deepEqual(BANNED, spec.banned.map((b: any) => [b.name, b.terms]));
});

test('banned names are recognised, and allowed ones are not', () => {
  for (const [text, want] of spec.cases) assert.equal(bannedIn(text), want, text);
});

const dataOf = (records: any[]) =>
  new Dataset([
    { entity: 'farm', data: { id: 'f', name: 'F' } },
    { entity: 'pond', data: { id: 'p', farmId: 'f', name: 'P', areaM2: 1000 } },
    { entity: 'crop', data: { id: 'c', pondId: 'p', species: 'vannamei', status: 'stocked', startDate: '2026-05-01' } },
    ...spec.products.map((data: any) => ({ entity: 'product', data })),
    ...records.map((r, i) => ({
      entity: 'record',
      data: { ...r, id: `r${i}`, cropId: 'c', occurredAt: `${r.localDate}T0${i}:00:00.000Z`, status: 'active' },
    })),
  ]);

test('residue risk follows the doses and the last antibiotic report', () => {
  for (const { name, records, expected } of spec.residue) assert.deepEqual(residueRisk(dataOf(records), 'c'), expected, name);
});

test('a crop at risk is urgent for the owner', () => {
  const at = (records: any[]) => attentionList(dataOf(records), [], '2026-06-30').filter((i) => i.kind === 'residue');
  assert.deepEqual(at(spec.residue[2].records).map((i) => [i.priority, i.cropId]), [['urgent', 'c']]);
  assert.deepEqual(at([]), []);
});

test('only a medicine with nothing written is unknown', () => {
  assert.equal(contentsMissing({ name: 'Aqua Cure', type: 'medicine' }), true);
  assert.equal(contentsMissing({ name: 'Aqua Cure', type: 'medicine', ingredients: 'Oxytetracycline' }), false);
  assert.equal(contentsMissing({ name: 'Zeolite', type: 'mineral' }), false);
  assert.equal(contentsMissing({ name: 'Chloramphenicol', type: 'medicine' }), false);
});
