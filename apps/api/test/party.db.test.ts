import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import { startApp } from './support';

let api: Awaited<ReturnType<typeof startApp>>;
before(async () => {
  api = await startApp();
});
after(async () => {
  await api.app.close();
});

const today = new Date().toISOString().slice(0, 10);

/** A new company (one farm) and helpers that talk to the sync endpoints as its owner. */
async function company(name = 'Party Aqua') {
  const me = await api.login();
  const signup = await api.call('POST', '/tenants', {
    token: me.access,
    headers: { 'idempotency-key': randomUUID() },
    body: { companyName: name, farmName: 'Farm', ponds: [{ areaM2: 4000 }] },
  });
  const token = signup.body.accessToken as string;
  const send = async (...ops: { type: string; data: object }[]) => {
    const res = await api.call('POST', '/sync/push', { token, body: { ops: ops.map((o) => ({ opId: randomUUID(), ...o })) } });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    return res.body.results as { status: string; reason?: string; fields?: string[] }[];
  };
  const pull = async (cursor = 0) => (await api.call('GET', `/sync/pull?cursor=${cursor}`, { token })).body as {
    changes: { entity: string; data: Record<string, any> }[];
    cursor: number;
  };
  const all = async (entity: string) => (await pull()).changes.filter((c) => c.entity === entity).map((c) => c.data);
  return { token, send, pull, all };
}

const party = (extra: object = {}) => ({ id: randomUUID(), kind: 'farmer', name: 'Ravi', ...extra });
const outcome = (r: { status: string; reason?: string }) => r.reason ?? r.status;

describe('parties', () => {
  test('every kind is stored with its details; dealers and suppliers also reach the older dealer list', async () => {
    const c = await company();
    const kinds = ['farmer', 'dealer', 'supplier', 'buyer', 'lab', 'technician', 'other'];
    const made = kinds.map((kind) => party({ kind, name: `A ${kind}` }));
    const full = party({
      kind: 'dealer', name: '  Sri Traders ', mobile: '+919876543210', village: 'Bhimavaram', gstin: '37ABCDE1234F1Z5',
      openingBalancePaise: -250_000, creditLimitPaise: 5_000_000,
    });
    const results = await c.send(...made.map((data) => ({ type: 'party.create', data })), { type: 'party.create', data: full });
    assert.deepEqual(results.map(outcome), Array(8).fill('applied'));

    const parties = await c.all('party');
    assert.equal(parties.length, 8);
    assert.deepEqual(parties.find((p) => p.id === full.id), {
      id: full.id, kind: 'dealer', name: 'Sri Traders', mobile: '+919876543210', village: 'Bhimavaram',
      gstin: '37ABCDE1234F1Z5', openingBalancePaise: -250_000, creditLimitPaise: 5_000_000, hidden: false,
    });
    const plain = parties.find((p) => p.name === 'A farmer')!;
    assert.deepEqual([plain.openingBalancePaise, plain.creditLimitPaise, plain.village], [0, null, null]);

    const legacy = (await c.all('dealer')).map((d) => d.name).sort();
    assert.deepEqual(legacy, ['A dealer', 'A supplier', 'Sri Traders']);
  });

  test('bad details are refused and name the field', async () => {
    const c = await company();
    const bad: [string, object][] = [
      ['kind', party({ kind: 'friend' })],
      ['name', party({ name: '   ' })],
      ['mobile', party({ mobile: '12345' })],
      ['gstin', party({ gstin: '37abcde1234f1z5' })],
      ['openingBalancePaise', party({ openingBalancePaise: 2_000_000_000_000 })],
      ['openingBalancePaise', party({ openingBalancePaise: 1.5 })],
      ['creditLimitPaise', party({ creditLimitPaise: -1 })],
      ['hiddenAt', party({ hiddenAt: '2026-01-01' })],
    ];
    const results = await c.send(...bad.map(([, data]) => ({ type: 'party.create', data })));
    results.forEach((r, i) => {
      assert.equal(r.status, 'rejected', bad[i]![0]);
      assert.equal(r.reason, 'invalid');
      assert.ok(r.fields?.includes(bad[i]![0]), `${bad[i]![0]}: ${r.fields}`);
    });
    assert.deepEqual(await c.all('party'), []);
  });

  test('two parties may share a mobile number, but not an id', async () => {
    const c = await company();
    const id = randomUUID();
    const results = await c.send(
      { type: 'party.create', data: party({ mobile: '+919000000001', name: 'Shop 1' }) },
      { type: 'party.create', data: party({ mobile: '+919000000001', name: 'Shop 2' }) },
      { type: 'party.create', data: party({ id }) },
      { type: 'party.create', data: party({ id }) },
    );
    assert.deepEqual(results.map(outcome), ['applied', 'applied', 'applied', 'id_conflict']);
  });

  test('a dealer sent the older way becomes a party of kind dealer', async () => {
    const c = await company();
    const id = randomUUID();
    assert.equal(outcome((await c.send({ type: 'dealer.create', data: { id, name: 'Old way', mobile: '+919000000002' } }))[0]!), 'applied');
    const found = (await c.all('party')).find((p) => p.id === id)!;
    assert.deepEqual([found.kind, found.name, found.mobile, found.openingBalancePaise, found.hidden], ['dealer', 'Old way', '+919000000002', 0, false]);
    assert.equal((await c.all('dealer')).find((d) => d.id === id)!.name, 'Old way');
  });

  test('an update changes only what is sent; null clears; kind and opening balance are fixed', async () => {
    const c = await company();
    const p = party({ kind: 'buyer', name: 'Old name', village: 'Kakinada', creditLimitPaise: 100, openingBalancePaise: 700 });
    await c.send({ type: 'party.create', data: p });
    const update = (data: object) => c.send({ type: 'party.update', data: { id: p.id, ...data } }).then((r) => r[0]!);

    assert.equal(outcome(await update({ name: ' New name ' })), 'applied');
    assert.equal(outcome(await update({ village: null, creditLimitPaise: null, gstin: '37ABCDE1234F1Z5' })), 'applied');
    const now = (await c.all('party')).find((x) => x.id === p.id)!;
    assert.deepEqual([now.name, now.village, now.creditLimitPaise, now.gstin, now.kind, now.openingBalancePaise], ['New name', null, null, '37ABCDE1234F1Z5', 'buyer', 700]);

    for (const fixed of [{ kind: 'dealer' }, { openingBalancePaise: 0 }, { hiddenAt: null }]) {
      const r = await update(fixed);
      assert.deepEqual([r.status, r.reason], ['rejected', 'invalid'], JSON.stringify(fixed));
    }
    assert.equal((await update({})).reason, 'invalid', 'nothing to change');
    assert.equal(outcome((await c.send({ type: 'party.update', data: { id: randomUUID(), name: 'x' } }))[0]!), 'unknown_party');
  });

  test('a hidden party takes no new entries, keeps its history, and can be shown again', async () => {
    const c = await company();
    const dealer = randomUUID();
    await c.send({ type: 'party.create', data: { id: dealer, kind: 'dealer', name: 'Sri Dealer' } });
    const payment = () => ({
      type: 'money.create',
      data: { id: randomUUID(), type: 'dealer_payment', localDate: today, occurredAt: new Date().toISOString(), data: { dealerId: dealer, amountPaise: 1_000 + Math.floor(Math.random() * 1e6) } },
    });
    assert.equal(outcome((await c.send(payment()))[0]!), 'applied');

    const before = (await c.pull()).cursor;
    assert.equal(outcome((await c.send({ type: 'party.hide', data: { id: dealer } }))[0]!), 'applied');
    const afterHide = (await c.pull()).cursor;
    assert.ok(afterHide > before, 'hiding is a change phones must learn');
    assert.equal(outcome((await c.send({ type: 'party.hide', data: { id: dealer } }))[0]!), 'applied');
    assert.equal((await c.pull()).cursor, afterHide, 'hiding twice changes nothing');

    assert.equal((await c.all('party')).find((p) => p.id === dealer)!.hidden, true);
    assert.equal((await c.all('dealer')).find((p) => p.id === dealer)!.hidden, true);
    assert.equal(outcome((await c.send(payment()))[0]!), 'party_hidden');
    assert.equal((await c.all('money')).length, 1, 'earlier history stays');

    await c.send({ type: 'party.show', data: { id: dealer } });
    assert.equal(outcome((await c.send(payment()))[0]!), 'applied');
    assert.equal((await c.all('party')).find((p) => p.id === dealer)!.hidden, false);
  });

  test('another company can neither see nor change a party', async () => {
    const mine = await company('Mine');
    const other = await company('Other');
    const p = party({ name: 'Mine only' });
    await mine.send({ type: 'party.create', data: p });
    assert.deepEqual(await other.all('party'), []);
    for (const type of ['party.update', 'party.hide', 'party.show']) {
      const [r] = await other.send({ type, data: { id: p.id, name: 'Taken' } });
      assert.ok(['unknown_party', 'invalid'].includes(r!.reason ?? ''), `${type}: ${r!.reason}`);
    }
    assert.equal((await mine.all('party')).find((x) => x.id === p.id)!.name, 'Mine only');
  });
});
