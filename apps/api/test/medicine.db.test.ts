import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { Change, Dataset, residueRisk } from '@aquaflow/farm';
import { randomMobile, startApp } from './support';

type Api = Awaited<ReturnType<typeof startApp>>;
let api: Api;
before(async () => {
  api = await startApp();
});
after(() => api.app.close());

const today = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const day = (ago: number) => new Date(Date.parse(today) - ago * 86_400_000).toISOString().slice(0, 10);

async function company() {
  const owner = await api.login();
  const made = await api.call('POST', '/tenants', {
    token: owner.access,
    headers: { 'idempotency-key': randomUUID() },
    body: { companyName: 'Clean Aqua', farmName: 'North', ponds: [{ areaM2: 1000 }, { areaM2: 1000 }] },
  });
  const { accessToken: token, tenantId } = made.body as { accessToken: string; tenantId: string };
  const pushAs = async (as: string, type: string, data: object) => {
    const r = (await api.call('POST', '/sync/push', { token: as, body: { ops: [{ opId: randomUUID(), type, data }] } })).body.results[0];
    return (r.reason ?? r.status) as string;
  };
  const push = (type: string, data: object) => pushAs(token, type, data);
  const data = async (as = token) => new Dataset((await api.call('GET', '/sync/pull?cursor=0', { token: as })).body.changes as Change[]);
  const [pondA, pondB] = (await data()).ponds.map((p) => p.id) as [string, string];
  const crops = { a: randomUUID(), b: randomUUID() };
  for (const [id, pondId] of [[crops.a, pondA], [crops.b, pondB]]) {
    assert.equal(
      await push('crop.start', { id, pondId, species: 'vannamei', startDate: day(20), stocking: { date: day(20), plCount: 1000 } }),
      'applied',
    );
  }
  const record = (type: string, cropId: string, body: object, localDate = today) => ({
    id: randomUUID(), type, cropId, localDate, occurredAt: new Date().toISOString(), data: body,
  });
  const join = async (role: string, scopes: object[]) => {
    const mobile = randomMobile();
    const invite = await api.call('POST', '/invites', { token, body: { mobile, role, scopes } });
    const person = await api.login(mobile);
    await api.call('POST', `/me/invites/${invite.body.id}/accept`, { token: person.access });
    return (await api.call('POST', '/auth/tenants/switch', { token: person.access, body: { tenantId } })).body.accessToken as string;
  };
  return { token, push, pushAs, data, pondA, crops, record, join };
}

const clear = { test: 'antibiotic', result: 'clear', lab: 'MPEDA lab', reportNo: 'R-1' };

test('contents can be written, changed and taken away, and an old phone leaves them alone', async () => {
  const f = await company();
  const id = randomUUID();
  const contents = async () => (await f.data()).find('product', id)!.ingredients;
  assert.equal(await f.push('product.create', { id, name: 'Aqua Cure', type: 'medicine', unit: 'kg', ingredients: 'Oxytetracycline' }), 'applied');
  assert.equal(await contents(), 'Oxytetracycline');
  assert.equal(await f.push('product.update', { id, name: 'Aqua Cure 2' }), 'applied');
  assert.equal(await contents(), 'Oxytetracycline');
  assert.equal(await f.push('product.update', { id, name: 'Aqua Cure', ingredients: ' ' }), 'invalid');
  assert.equal(await f.push('product.update', { id, name: 'Aqua Cure', ingredients: null }), 'applied');
  assert.equal(await contents(), null);
});

test('a banned dose is saved, named in the history and settled only by a later clear report', async () => {
  const f = await company();
  const [bad, good] = [randomUUID(), randomUUID()];
  await f.push('product.create', { id: bad, name: 'Aqua Cure', type: 'medicine', unit: 'kg', ingredients: 'Furazolidone' });
  await f.push('product.create', { id: good, name: 'Zeolite', type: 'mineral', unit: 'kg' });
  const dose = (productId: string) => f.record('treatment', f.crops.a, { productId, quantity: 1000, withdrawalDays: 0, reason: 'Vibrio' }, day(9));
  assert.equal(await f.push('record.create', dose(good)), 'applied');
  assert.equal(residueRisk(await f.data(), f.crops.a), null);
  assert.equal(await f.push('record.create', dose(bad)), 'applied');
  assert.deepEqual(residueRisk(await f.data(), f.crops.a), { banned: ['Nitrofurans'], found: null });
  const log = (await api.call('GET', '/audit', { token: f.token })).body.entries as any[];
  assert.deepEqual(log.filter((e) => e.detail?.banned).map((e) => e.detail.banned), ['Nitrofurans']);

  const report = f.record('lab', f.crops.a, clear, day(2));
  assert.equal(await f.push('record.create', report), 'applied');
  assert.equal(residueRisk(await f.data(), f.crops.a), null);
  assert.equal(await f.push('record.void', { id: report.id }), 'applied');
  assert.ok(residueRisk(await f.data(), f.crops.a), 'removing the report brings the warning back');
});

test('a report says what was found, and is accepted after the crop closed', async () => {
  const f = await company();
  const lab = (body: object) => f.record('lab', f.crops.a, body);
  assert.equal(await f.push('record.create', lab({ test: 'antibiotic', result: 'found' })), 'invalid');
  assert.equal(await f.push('record.create', lab({ test: 'antibiotic', result: 'found', found: ' ' })), 'invalid');
  assert.equal(await f.push('record.create', lab({ test: 'antibiotic', result: 'clear', found: 'AOZ' })), 'invalid');
  assert.equal(await f.push('record.create', lab({ test: 'taste', result: 'clear' })), 'invalid');
  assert.equal(await f.push('crop.close', { cropId: f.crops.a }), 'applied');
  const found = lab({ test: 'antibiotic', result: 'found', found: 'AOZ 1.2 ppb' });
  assert.equal(await f.push('record.create', found), 'applied');
  assert.deepEqual(residueRisk(await f.data(), f.crops.a), { banned: [], found: 'AOZ 1.2 ppb' });
  assert.equal(await f.push('record.void', { id: found.id }), 'applied');
});

test('a worker cannot enter or remove a report, and sees only those of the assigned pond', async () => {
  const f = await company();
  const mine = f.record('lab', f.crops.a, clear);
  const other = f.record('lab', f.crops.b, clear);
  for (const r of [mine, other]) assert.equal(await f.push('record.create', r), 'applied');
  const scope = [{ kind: 'pond', targetId: f.pondA }];
  const worker = await f.join('worker', scope);
  assert.equal(await f.pushAs(worker, 'record.create', f.record('lab', f.crops.a, clear)), 'forbidden');
  assert.equal(await f.pushAs(worker, 'record.void', { id: mine.id }), 'forbidden');
  const seen = await f.data(worker);
  assert.deepEqual(seen.activeRecords.filter((r) => r.type === 'lab').map((r) => r.id), [mine.id]);

  const supervisor = await f.join('supervisor', scope);
  assert.equal(await f.pushAs(supervisor, 'record.create', f.record('lab', f.crops.a, clear)), 'applied');
  assert.equal(await f.pushAs(supervisor, 'record.create', f.record('lab', f.crops.b, clear)), 'forbidden');

  const stranger = await company();
  assert.equal(await stranger.push('record.create', stranger.record('lab', f.crops.a, clear)), 'unknown_crop');
  assert.equal(await stranger.push('record.void', { id: mine.id }), 'unknown_record');
});
