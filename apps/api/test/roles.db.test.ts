import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import { randomMobile, startApp } from './support';

let api: Awaited<ReturnType<typeof startApp>>;
before(async () => {
  api = await startApp();
});
after(async () => {
  await api.app.close();
});

const today = new Date().toISOString().slice(0, 10);
const now = () => new Date().toISOString();

interface Scope {
  kind: 'company' | 'farm' | 'pond';
  targetId?: string;
}
const company: Scope[] = [{ kind: 'company' }];

function client(token: string) {
  const send = async (...ops: { type: string; data: object }[]) => {
    const res = await api.call('POST', '/sync/push', { token, body: { ops: ops.map((o) => ({ opId: randomUUID(), ...o })) } });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    return (res.body.results as { status: string; reason?: string }[]).map((r) => r.reason ?? r.status);
  };
  const pull = async () => {
    const res = await api.call('GET', '/sync/pull?cursor=0', { token });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    return res.body as { access: { role: string; permissions: string[]; key: string }; changes: { entity: string; data: any }[] };
  };
  const of = async (entity: string) => (await pull()).changes.filter((c) => c.entity === entity).map((c) => c.data);
  return { token, send, pull, of };
}

const record = (cropId: string, type: string, data: object, extra: object = {}) => ({
  type: 'record.create',
  data: { id: randomUUID(), cropId, type, localDate: today, occurredAt: now(), data, ...extra },
});
const expense = (cropId: string, amountPaise = 100) => ({
  type: 'money.create',
  data: { id: randomUUID(), cropId, type: 'expense', localDate: today, occurredAt: now(), data: { category: 'labour', amountPaise } },
});

/** A company with two farms: a crop, stock bought on credit and feed used on the first farm. */
async function business() {
  const me = await api.login();
  const signup = await api.call('POST', '/tenants', {
    token: me.access,
    headers: { 'idempotency-key': randomUUID() },
    body: { companyName: 'Role Aqua', farmName: 'North', ponds: [{ areaM2: 4000 }, { areaM2: 5000 }] },
  });
  const owner = client(signup.body.accessToken);
  const [north] = await owner.of('farm');
  const [pond1, pond2] = await owner.of('pond');
  const ids = {
    tenant: signup.body.tenantId as string,
    north: north.id as string,
    pond1: pond1.id as string,
    pond2: pond2.id as string,
    south: randomUUID(),
    pond3: randomUUID(),
    crop1: randomUUID(),
    crop3: randomUUID(),
    feed: randomUUID(),
    dealer: randomUUID(),
    receipt: randomUUID(),
  };
  const crop = (id: string, pondId: string) => ({
    type: 'crop.start',
    data: { id, pondId, species: 'vannamei', startDate: today, stocking: { date: today, plCount: 1000 } },
  });
  const results = await owner.send(
    { type: 'farm.create', data: { id: ids.south, name: 'South' } },
    { type: 'pond.create', data: { id: ids.pond3, farmId: ids.south, name: 'S1', areaM2: 1000 } },
    crop(ids.crop1, ids.pond1),
    crop(ids.crop3, ids.pond3),
    { type: 'product.create', data: { id: ids.feed, name: 'Feed', type: 'feed', unit: 'kg' } },
    { type: 'dealer.create', data: { id: ids.dealer, name: 'Dealer' } },
    {
      type: 'record.create',
      data: {
        id: ids.receipt, farmId: ids.north, type: 'receipt', localDate: today, occurredAt: now(),
        data: { productId: ids.feed, quantity: 100_000 },
        money: { id: randomUUID(), totalPaise: 900_000, payment: 'credit', dealerId: ids.dealer },
      },
    },
    record(ids.crop1, 'feed', { mealNo: 1, quantityG: 1000, productId: ids.feed }),
    expense(ids.crop1),
    record(ids.crop3, 'feed', { mealNo: 1, quantityG: 2000 }),
  );
  assert.deepEqual(results, Array(10).fill('applied'));

  /** Invites a new person, who signs in, accepts and works in this company. */
  async function join(role: string, scopes: Scope[] = company, as = owner) {
    const mobile = randomMobile();
    const invite = await api.call('POST', '/invites', { token: as.token, body: { mobile, role, scopes } });
    assert.equal(invite.status, 201, JSON.stringify(invite.body));
    const person = await api.login(mobile);
    const profile = (await api.call('GET', '/me', { token: person.access })).body;
    assert.deepEqual(profile.invites.map((i: any) => [i.company, i.role]), [['Role Aqua', role]]);
    assert.deepEqual(profile.companies, [], 'being invited is not being a member');
    const accepted = await api.call('POST', `/me/invites/${invite.body.id}/accept`, { token: person.access });
    assert.equal(accepted.status, 200, JSON.stringify(accepted.body));
    const switched = await api.call('POST', '/auth/tenants/switch', { token: person.access, body: { tenantId: ids.tenant } });
    const list = (await api.call('GET', '/members', { token: owner.token })).body.members;
    const memberId = list.find((m: any) => m.mobile === mobile).id as string;
    return { ...client(switched.body.accessToken), mobile, memberId, signedIn: person.access, inviteId: invite.body.id as string };
  }

  return { owner, ids, join };
}

const ROLES = ['owner', 'manager', 'supervisor', 'worker', 'technician', 'storekeeper', 'accountant'] as const;
type Role = (typeof ROLES)[number];

describe('roles', () => {
  test('every route and operation, called as every role', async () => {
    const b = await business();
    const people = {} as Record<Role, ReturnType<typeof client>>;
    for (const role of ROLES) people[role] = role === 'owner' ? b.owner : await b.join(role);

    const allowed = (...roles: Role[]) => new Set<Role>(roles);
    const everyone = allowed(...ROLES);
    const routes: [string, string, Set<Role>][] = [
      ['GET', '/sync/pull?cursor=0', everyone],
      ['GET', '/farms', everyone],
      ['GET', '/company', everyone],
      ['GET', '/admin/companies', allowed()],
      ['GET', '/roles', allowed('owner')],
      ['GET', '/members', allowed('owner')],
      ['GET', '/audit', allowed('owner')],
    ];
    for (const [method, path, who] of routes) {
      for (const role of ROLES) {
        const status = (await api.call(method, path, { token: people[role].token })).status;
        assert.equal(status, who.has(role) ? 200 : 403, `${role} ${path}`);
      }
    }
    for (const role of ROLES.filter((r) => r !== 'owner')) {
      const invite = await api.call('POST', '/invites', {
        token: people[role].token,
        body: { mobile: randomMobile(), role: 'worker', scopes: company },
      });
      assert.equal(invite.status, 403, `${role} invites`);
      for (const [method, path, body] of [
        ['POST', '/company/packs', { pack: 'farm_shrimp', enabled: false }],
        ['PUT', '/company/business-types', { businessTypes: ['lab'] }],
        ['POST', '/company/branches', { name: 'East' }],
      ] as const) {
        assert.equal((await api.call(method, path, { token: people[role].token, body })).status, 403, `${role} ${path}`);
      }
    }

    const { ids } = b;
    const water = () => record(ids.crop1, 'water', { session: 'other', doMgL: 5 });
    const plan = () => ({
      type: 'plan.save',
      data: { id: randomUUID(), pondId: ids.pond2, type: 'sampling', slot: '', time: '07:00', graceMinutes: 30, needsCheck: false },
    });
    // Each operation is built afresh, so one role's success cannot upset the next.
    const ops: [string, () => { type: string; data: object }, Set<Role>][] = [
      ['add a farm', () => ({ type: 'farm.create', data: { id: randomUUID(), name: 'F' } }), allowed('owner', 'manager')],
      ['add a pond', () => ({ type: 'pond.create', data: { id: randomUUID(), farmId: ids.north, name: 'p', areaM2: 1 } }), allowed('owner', 'manager')],
      ['farm limits', () => ({ type: 'settings.save', data: { farmId: ids.north, limits: {} } }), allowed('owner', 'manager', 'technician')],
      ['reminder time', () => ({ type: 'settings.save', data: { farmId: ids.north, limits: {}, reminderTime: `0${1 + Math.floor(Math.random() * 9)}:3${Math.floor(Math.random() * 10)}` } }), allowed('owner', 'manager')],
      ['lab report', () => record(ids.crop3, 'lab', { test: 'water', result: 'clear' }), allowed('owner', 'manager', 'supervisor', 'technician')],
      ['recost', () => ({ type: 'crop.recost', data: { cropId: ids.crop1 } }), allowed('owner', 'manager')],
      ['reopen', () => ({ type: 'crop.reopen', data: { cropId: ids.crop1 } }), allowed('owner')],
      ['schedule', plan, allowed('owner', 'manager', 'supervisor')],
      ['daily entry', water, allowed('owner', 'manager', 'supervisor', 'worker', 'technician')],
      ['survival figure', () => record(ids.crop3, 'survival', { survivalBp: 9000 }), allowed('owner', 'manager', 'supervisor')],
      ['issue stock', () => record(ids.crop1, 'issue', { productId: ids.feed, quantity: 1 }), allowed('owner', 'manager', 'supervisor', 'storekeeper')],
      ['partial harvest', () => record(ids.crop1, 'harvest', { weightG: 1, countPerKg: 40, final: false }), allowed('owner', 'manager')],
      ['priced harvest', () => record(ids.crop1, 'harvest', { weightG: 1, countPerKg: 40, final: false }, { money: { id: randomUUID(), pricePerKgPaise: 1, deductionsPaise: 0 } }), allowed('owner')],
      ['expense', () => expense(ids.crop1, 1 + Math.floor(Math.random() * 1e6)), allowed('owner', 'accountant')],
      ['dealer', () => ({ type: 'dealer.create', data: { id: randomUUID(), name: 'D' } }), allowed('owner', 'accountant')],
      ['add a party', () => ({ type: 'party.create', data: { id: randomUUID(), kind: 'farmer', name: 'P' } }), allowed('owner', 'accountant')],
      ['change a party', () => ({ type: 'party.update', data: { id: randomUUID(), name: 'P' } }), allowed('owner', 'accountant')],
      ['hide a party', () => ({ type: 'party.hide', data: { id: randomUUID() } }), allowed('owner', 'accountant')],
      ['show a party', () => ({ type: 'party.show', data: { id: randomUUID() } }), allowed('owner', 'accountant')],
      ['delivery without a price', () => ({
        type: 'record.create',
        data: {
          id: randomUUID(), farmId: ids.north, type: 'receipt', localDate: today, occurredAt: now(),
          data: { productId: ids.feed, quantity: 1 + Math.floor(Math.random() * 1e6) },
        },
      }), allowed('owner', 'manager', 'supervisor', 'storekeeper')],
      ['price a delivery', () => ({
        type: 'money.price',
        data: { id: randomUUID(), recordId: ids.receipt, totalPaise: 1, payment: 'cash' },
      }), allowed('owner', 'accountant')],
      ['product', () => ({ type: 'product.create', data: { id: randomUUID(), name: 'P', type: 'other', unit: 'kg' } }), allowed('owner', 'manager', 'supervisor', 'storekeeper')],
    ];
    for (const [name, make, who] of ops) {
      for (const role of ROLES) {
        const [result] = await people[role].send(make());
        assert.equal(result !== 'forbidden', who.has(role), `${role} ${name}: ${result}`);
      }
    }
  });

  test('a worker receives no money and nothing outside their pond', async () => {
    const b = await business();
    const worker = await b.join('worker', [{ kind: 'pond', targetId: b.ids.pond1 }]);
    await b.owner.send({ type: 'crop.close', data: { cropId: b.ids.crop1 } });
    const all = (await worker.pull()).changes;
    const names = (entity: string) => all.filter((c) => c.entity === entity).map((c) => c.data.id).sort();
    assert.deepEqual(names('money'), []);
    assert.deepEqual(names('dealer'), []);
    assert.deepEqual(names('farm'), [b.ids.north]);
    assert.deepEqual(names('pond'), [b.ids.pond1]);
    assert.deepEqual(names('crop'), [b.ids.crop1]);
    assert.equal(all.find((c) => c.entity === 'crop')!.data.frozenStock, null);
    // Their pond's feed, but not the farm's purchases or the other farm.
    assert.deepEqual(all.filter((c) => c.entity === 'record').map((c) => c.data.type), ['feed']);
    assert.ok(!JSON.stringify(all).includes('Paise'), 'no amount anywhere');
    const farms = (await api.call('GET', '/farms', { token: worker.token })).body.farms;
    assert.deepEqual(farms.map((f: any) => [f.id, f.ponds.length]), [[b.ids.north, 1]]);
  });

  test('writing outside the scope is refused', async () => {
    const b = await business();
    const { ids } = b;
    const supervisor = await b.join('supervisor', [{ kind: 'farm', targetId: ids.north }]);
    const worker = await b.join('worker', [{ kind: 'pond', targetId: ids.pond2 }]);
    const mine = (await b.owner.of('record')).find((r) => r.cropId === ids.crop3)!;
    assert.deepEqual(
      await supervisor.send(
        record(ids.crop1, 'mortality', { count: 1 }),
        record(ids.crop3, 'mortality', { count: 1 }),
        { type: 'record.void', data: { id: mine.id } },
        record(randomUUID(), 'mortality', { count: 1 }),
      ),
      ['applied', 'forbidden', 'forbidden', 'forbidden'],
    );
    assert.deepEqual(await worker.send(record(ids.crop1, 'mortality', { count: 1 })), ['forbidden']);
  });

  test('only a supervisor replaces what someone else entered', async () => {
    const b = await business();
    const worker = await b.join('worker');
    const supervisor = await b.join('supervisor');
    const theirs = (await b.owner.of('record')).find((r) => r.cropId === b.ids.crop1 && r.type === 'feed')!;
    const fix = () => record(b.ids.crop1, 'feed', { mealNo: 1, quantityG: 900 }, { supersedesId: theirs.id });
    assert.deepEqual(await worker.send(fix()), ['forbidden']);
    assert.deepEqual(await supervisor.send(fix()), ['applied']);
    const own = record(b.ids.crop1, 'feed', { mealNo: 2, quantityG: 5 });
    await worker.send(own);
    assert.deepEqual(
      await worker.send(record(b.ids.crop1, 'feed', { mealNo: 2, quantityG: 6 }, { supersedesId: own.data.id })),
      ['applied'],
    );
  });

  test('a correction never takes a price away', async () => {
    const b = await business();
    const store = await b.join('storekeeper');
    const accountant = await b.join('accountant');
    const delivery = (extra: object = {}) => ({
      type: 'record.create',
      data: {
        id: randomUUID(), farmId: b.ids.north, type: 'receipt', localDate: today, occurredAt: now(),
        data: { productId: b.ids.feed, quantity: 5000, batchNo: randomUUID().slice(0, 8) }, ...extra,
      },
    });
    const price = () => ({ id: randomUUID(), totalPaise: 40_000, payment: 'credit', dealerId: b.ids.dealer });
    const counted = async () => (await b.owner.of('money')).filter((m) => m.type === 'purchase' && m.status === 'active').length;

    const mine = delivery();
    assert.deepEqual(await store.send(mine), ['applied']);
    // Before a price exists the storekeeper corrects it freely.
    const again = delivery({ supersedesId: mine.data.id });
    assert.deepEqual(await store.send(again), ['applied']);
    // A correction made on a phone that has not yet heard of the price, held for another reason.
    assert.deepEqual(await accountant.send({ type: 'money.price', data: { recordId: again.data.id, ...price() } }), ['applied']);
    assert.equal(await counted(), 2);

    // With a price on it: not without money.edit, and not without saying the new price.
    assert.deepEqual(await store.send(delivery({ supersedesId: again.data.id })), ['forbidden']);
    assert.deepEqual(await b.owner.send(delivery({ supersedesId: again.data.id })), ['price_needed']);
    assert.equal(await counted(), 2);

    // With both, it replaces the old price and is written in the audit log.
    const fixed = delivery({ supersedesId: again.data.id, money: price() });
    assert.deepEqual(await b.owner.send(fixed), ['applied']);
    assert.equal(await counted(), 2);
    const log = JSON.stringify((await api.call('GET', '/audit', { token: b.owner.token })).body);
    assert.ok(log.includes(again.data.id));
  });

  test('accepting a held correction never takes a price away', async () => {
    const b = await business();
    const store = await b.join('storekeeper');
    const product = randomUUID();
    await b.owner.send({ type: 'product.create', data: { id: product, name: 'Lime', type: 'mineral', unit: 'kg' } });
    const delivery = (batchNo: string, supersedesId?: string) => ({
      type: 'record.create',
      data: {
        id: randomUUID(), farmId: b.ids.north, type: 'receipt', localDate: today, occurredAt: now(),
        data: { productId: product, quantity: 5000, batchNo }, supersedesId,
      },
    });
    const mine = delivery('A');
    // The correction looks like the other delivery, so it waits. It is made before anything is priced.
    const held = delivery('B', mine.data.id);
    assert.deepEqual(await store.send(mine, delivery('B'), held), ['applied', 'applied', 'duplicate_purchase']);
    await b.owner.send({ type: 'money.price', data: { id: randomUUID(), recordId: mine.data.id, totalPaise: 100, payment: 'cash' } });

    assert.deepEqual(await b.owner.send({ type: 'record.accept', data: { id: held.data.id } }), ['price_needed']);
    const records = await b.owner.of('record');
    assert.equal(records.find((r) => r.id === mine.data.id).status, 'active');
    assert.equal((await b.owner.of('money')).filter((m) => m.recordId === mine.data.id && m.status === 'active').length, 1);
  });

  test('changing or removing a member takes effect at once and tells the phone to start again', async () => {
    const b = await business();
    const worker = await b.join('worker');
    const before = (await worker.pull()).access.key;
    const patch = await api.call('PATCH', `/members/${worker.memberId}`, {
      token: b.owner.token,
      body: { role: 'worker', scopes: [{ kind: 'pond', targetId: b.ids.pond2 }] },
    });
    assert.equal(patch.status, 204, JSON.stringify(patch.body));
    const after = await worker.pull();
    assert.notEqual(after.access.key, before);
    assert.deepEqual(after.changes.filter((c) => c.entity === 'pond').map((c) => c.data.id), [b.ids.pond2]);

    assert.equal((await api.call('DELETE', `/members/${worker.memberId}`, { token: b.owner.token })).status, 204);
    assert.equal((await api.call('GET', '/sync/pull?cursor=0', { token: worker.token })).status, 403);
    assert.deepEqual((await api.call('GET', '/me', { token: worker.signedIn })).body.companies, []);
  });

  test('removing a person also cancels an invitation still open to them', async () => {
    const b = await business();
    const worker = await b.join('worker');
    const again = await api.call('POST', '/invites', {
      token: b.owner.token,
      body: { mobile: worker.mobile, role: 'worker', scopes: company },
    });
    assert.equal(again.status, 201, JSON.stringify(again.body));
    assert.equal((await api.call('DELETE', `/members/${worker.memberId}`, { token: b.owner.token })).status, 204);
    const accepted = await api.call('POST', `/me/invites/${again.body.id}/accept`, { token: worker.signedIn });
    assert.equal(accepted.status, 404);
  });

  test('invitations: one use, for the number invited, and not after cancelling', async () => {
    const b = await business();
    const worker = await b.join('worker');
    const accept = (id: string, token: string) => api.call('POST', `/me/invites/${id}/accept`, { token });
    assert.equal((await accept(worker.inviteId, worker.signedIn)).status, 404);

    const mobile = randomMobile();
    const invite = await api.call('POST', '/invites', { token: b.owner.token, body: { mobile, role: 'worker', scopes: company } });
    const stranger = await api.login();
    assert.equal((await accept(invite.body.id, stranger.access)).status, 404);
    assert.equal((await api.call('DELETE', `/invites/${invite.body.id}`, { token: b.owner.token })).status, 204);
    const invited = await api.login(mobile);
    assert.equal((await accept(invite.body.id, invited.access)).status, 404);
    assert.deepEqual((await api.call('GET', '/me', { token: invited.access })).body.invites, []);

    const bad = (body: object) => api.call('POST', '/invites', { token: b.owner.token, body: { mobile, ...body } });
    assert.equal((await bad({ role: 'king', scopes: company })).status, 400);
    assert.equal((await bad({ role: 'worker', scopes: [] })).status, 400);
    assert.equal((await bad({ role: 'worker', scopes: [{ kind: 'pond', targetId: randomUUID() }] })).status, 400);
    assert.equal((await bad({ role: 'owner', scopes: [{ kind: 'farm', targetId: b.ids.north }] })).status, 400);
  });

  test('a company keeps an owner, and the audit log says who changed what', async () => {
    const b = await business();
    const members = (await api.call('GET', '/members', { token: b.owner.token })).body.members;
    const me = members.find((m: any) => m.you);
    const demote = await api.call('PATCH', `/members/${me.id}`, { token: b.owner.token, body: { role: 'worker', scopes: company } });
    assert.equal(demote.status, 409);
    assert.equal((await api.call('DELETE', `/members/${me.id}`, { token: b.owner.token })).status, 409);

    await b.join('worker');
    const entries = (await api.call('GET', '/audit', { token: b.owner.token })).body.entries;
    const actions = entries.map((e: any) => e.action);
    for (const action of ['member.invite', 'member.join', 'money.create', 'record.create', 'farm.create', 'pond.create', 'crop.start']) assert.ok(actions.includes(action), action);
    assert.ok(entries.every((e: any) => e.by.startsWith('+91')));
  });
});

describe('daily tasks', () => {
  const plan = (pondId: string, change: object = {}) => ({
    type: 'plan.save',
    data: { id: randomUUID(), pondId, type: 'feed', slot: '1', time: '07:00', graceMinutes: 30, needsCheck: true, ...change },
  });

  test('a schedule reaches the workers of that pond only, and one slot is planned once', async () => {
    const b = await business();
    const supervisor = await b.join('supervisor');
    const mine = await b.join('worker', [{ kind: 'pond', targetId: b.ids.pond1 }]);
    const other = await b.join('worker', [{ kind: 'pond', targetId: b.ids.pond2 }]);
    const morning = plan(b.ids.pond1);
    assert.deepEqual(
      await supervisor.send(morning, plan(b.ids.pond1), plan(b.ids.pond1, { slot: 'morning' }), plan(b.ids.pond1, { time: '25:00', slot: '2' })),
      ['applied', 'plan_exists', 'invalid', 'invalid'],
    );
    assert.deepEqual((await mine.of('plan')).map((p) => [p.type, p.slot, p.time, p.deleted]), [['feed', '1', '07:00', false]]);
    assert.deepEqual(await other.of('plan'), []);
    await supervisor.send({ type: 'plan.remove', data: { id: morning.data.id } });
    assert.equal((await mine.of('plan'))[0].deleted, true);
    assert.deepEqual(await supervisor.send(plan(b.ids.pond1)), ['applied']);
  });

  test('an entry is checked by someone else; a rejected one stops counting and says why', async () => {
    const b = await business();
    const worker = await b.join('worker');
    const supervisor = await b.join('supervisor');
    const entry = record(b.ids.crop1, 'water', { session: 'morning', doMgL: 5 });
    await worker.send(entry);
    const verify = { type: 'record.verify', data: { id: entry.data.id } };
    assert.deepEqual(await worker.send(verify), ['forbidden']);
    const own = record(b.ids.crop1, 'mortality', { count: 1 });
    assert.deepEqual(await supervisor.send(own, { type: 'record.verify', data: { id: own.data.id } }), ['applied', 'own_entry']);
    assert.deepEqual(await supervisor.send(verify), ['applied']);
    const saved = async () => (await worker.of('record')).find((r) => r.id === entry.data.id)!;
    assert.ok((await saved()).verifiedAt);
    assert.ok((await saved()).createdBy);

    assert.deepEqual(
      await supervisor.send({ type: 'record.reject', data: { id: entry.data.id, reason: 'meter not rinsed' } }),
      ['applied'],
    );
    assert.deepEqual(
      [(await saved()).status, (await saved()).reviewReason, (await saved()).verifiedAt],
      ['void', 'rejected: meter not rinsed', null],
    );
    // The same session can be entered again.
    assert.deepEqual(await worker.send(record(b.ids.crop1, 'water', { session: 'morning', doMgL: 4.8 })), ['applied']);
    const note = record(b.ids.crop1, 'delay', { planId: randomUUID(), reason: 'power cut' });
    assert.deepEqual(await worker.send(note), ['applied']);
  });
});
