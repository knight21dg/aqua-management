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

const day = (back = 0) => new Date(Date.now() + 5.5 * 3_600_000 - back * 86_400_000).toISOString().slice(0, 10);

interface Scope {
  kind: 'company' | 'farm' | 'pond';
  targetId?: string;
}

function client(token: string) {
  const send = async (...ops: { type: string; data: object }[]) => {
    const res = await api.call('POST', '/sync/push', { token, body: { ops: ops.map((o) => ({ opId: randomUUID(), ...o })) } });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    return (res.body.results as { status: string; reason?: string }[]).map((r) => r.reason ?? r.status);
  };
  const of = async (entity: string) => {
    const res = await api.call('GET', '/sync/pull?cursor=0', { token });
    return (res.body.changes as { entity: string; data: any }[]).filter((c) => c.entity === entity).map((c) => c.data);
  };
  return { token, send, of };
}

const water = (cropId: string, data: object, id = randomUUID(), back = 0) => ({
  type: 'record.create',
  data: { id, cropId, type: 'water', localDate: day(back), occurredAt: new Date().toISOString(), data: { session: 'other', ...data } },
});

/** One farm, two stocked ponds, and a way to add people. */
async function business() {
  const mobile = randomMobile();
  const me = await api.login(mobile);
  const signup = await api.call('POST', '/tenants', {
    token: me.access,
    headers: { 'idempotency-key': randomUUID() },
    body: { companyName: 'Alert Aqua', farmName: 'North', ponds: [{ areaM2: 4000 }, { areaM2: 5000 }] },
  });
  const owner = { ...client(signup.body.accessToken), mobile };
  const [farm] = await owner.of('farm');
  const [pond1, pond2] = await owner.of('pond');
  const crop1 = randomUUID();
  const crop2 = randomUUID();
  const start = (id: string, pondId: string) => ({
    type: 'crop.start',
    data: { id, pondId, species: 'vannamei', startDate: day(), stocking: { date: day(), plCount: 1000 } },
  });
  assert.deepEqual(await owner.send(start(crop1, pond1.id), start(crop2, pond2.id)), ['applied', 'applied']);

  async function join(role: string, scopes: Scope[] = [{ kind: 'company' }]) {
    const mobile = randomMobile();
    const invite = await api.call('POST', '/invites', { token: owner.token, body: { mobile, role, scopes } });
    const person = await api.login(mobile);
    await api.call('POST', `/me/invites/${invite.body.id}/accept`, { token: person.access });
    const switched = await api.call('POST', '/auth/tenants/switch', {
      token: person.access,
      body: { tenantId: signup.body.tenantId },
    });
    const members = (await api.call('GET', '/members', { token: owner.token })).body.members;
    const memberId = members.find((m: any) => m.mobile === mobile).id as string;
    return { ...client(switched.body.accessToken), mobile, memberId };
  }

  return { owner, join, farmId: farm.id as string, pond1: pond1.id as string, pond2: pond2.id as string, crop1, crop2 };
}

/** Messages are sent after the push has been answered. */
async function sentTo(...people: { mobile: string }[]) {
  await new Promise((done) => setTimeout(done, 400));
  const mine = new Set(people.map((p) => p.mobile));
  return api.messages.filter((m) => mine.has(m.mobile));
}

describe('water alerts', () => {
  test('a reading below the critical oxygen level raises one alert and tells those who work at the pond', async () => {
    const b = await business();
    const supervisor = await b.join('supervisor');
    const worker = await b.join('worker', [{ kind: 'pond', targetId: b.pond1 }]);
    const technician = await b.join('technician', [{ kind: 'farm', targetId: b.farmId }]);
    const elsewhere = await b.join('worker', [{ kind: 'pond', targetId: b.pond2 }]);
    const accountant = await b.join('accountant');
    const gone = await b.join('supervisor');
    assert.equal((await api.call('DELETE', `/members/${gone.memberId}`, { token: b.owner.token })).status, 204);

    assert.deepEqual(await worker.send(water(b.crop1, { doMgL: 2.8 })), ['applied']);

    const [alert, ...rest] = await b.owner.of('alert');
    assert.equal(rest.length, 0);
    assert.deepEqual(
      [alert.pondId, alert.parameter, alert.breach, alert.severity, alert.value, alert.limit, alert.clearedAt, alert.ackedAt],
      [b.pond1, 'doMgL', 'low', 'critical', 2.8, 3, null, null],
    );
    // The worker entered it; the others are not at this pond, may not act on it, or have left.
    const told = await sentTo(b.owner, supervisor, worker, technician, elsewhere, accountant, gone);
    assert.deepEqual(told.map((m) => m.mobile).sort(), [b.owner.mobile, supervisor.mobile, technician.mobile].sort());
    assert.match(told[0]!.message, /^URGENT\. AquaFlow, .+: dissolved oxygen 2\.8 mg\/L, below the safe limit 3\.$/);
    // Someone at another pond is not even sent the alert.
    assert.deepEqual(await elsewhere.of('alert'), []);
  });

  test('a warning goes to those who check entries; it is sent once, again only when it gets worse', async () => {
    const b = await business();
    const supervisor = await b.join('supervisor');
    const technician = await b.join('technician');
    await b.owner.send(water(b.crop1, { doMgL: 3.5 }));
    assert.equal((await b.owner.of('alert'))[0].severity, 'warning');
    assert.equal((await sentTo(supervisor)).length, 1);
    assert.equal((await sentTo(technician)).length, 0);

    // Still a warning: the figure is brought up to date, nobody is told again.
    await b.owner.send(water(b.crop1, { doMgL: 3.4 }));
    const [row] = await b.owner.of('alert');
    assert.equal(row.value, 3.4);
    assert.equal((await sentTo(supervisor)).length, 1);

    assert.deepEqual(await supervisor.send({ type: 'alert.ack', data: { id: row.id } }), ['applied']);
    await b.owner.send(water(b.crop1, { doMgL: 2.5 }));
    const [worse] = await b.owner.of('alert');
    assert.deepEqual([worse.id, worse.severity, worse.ackedAt], [row.id, 'critical', null]);
    assert.equal((await sentTo(supervisor)).length, 2);
    assert.equal((await sentTo(technician)).length, 1);
  });

  test('a newer reading within range clears it; removing that reading brings it back', async () => {
    const b = await business();
    await b.owner.send(water(b.crop1, { doMgL: 2.8 }));
    // A reading of something else says nothing about oxygen.
    await b.owner.send(water(b.crop1, { ph: 8 }));
    assert.equal((await b.owner.of('alert'))[0].clearedAt, null);

    const good = randomUUID();
    await b.owner.send(water(b.crop1, { doMgL: 5 }, good));
    assert.notEqual((await b.owner.of('alert'))[0].clearedAt, null);

    await b.owner.send({ type: 'record.void', data: { id: good } });
    const alerts = await b.owner.of('alert');
    assert.equal(alerts.length, 2);
    assert.equal(alerts.filter((a) => a.clearedAt === null).length, 1);
  });

  test('safe ranges, old readings and a closed crop', async () => {
    const b = await business();
    // Entered late: what was wrong last week is not news.
    await b.owner.send(water(b.crop1, { doMgL: 2 }, randomUUID(), 5));
    assert.deepEqual(await b.owner.of('alert'), []);

    await b.owner.send(water(b.crop2, { doMgL: 4.5 }));
    assert.deepEqual(await b.owner.of('alert'), []);
    await b.owner.send({ type: 'settings.save', data: { farmId: b.farmId, limits: { doMin: 5 } } });
    const [raised] = await b.owner.of('alert');
    assert.deepEqual([raised.pondId, raised.limit, raised.severity], [b.pond2, 5, 'warning']);

    assert.deepEqual(await b.owner.send({ type: 'crop.close', data: { cropId: b.crop2 } }), ['applied']);
    assert.notEqual((await b.owner.of('alert'))[0].clearedAt, null);
  });

  test('who may acknowledge, and no other company can', async () => {
    const b = await business();
    const worker = await b.join('worker', [{ kind: 'pond', targetId: b.pond1 }]);
    const elsewhere = await b.join('worker', [{ kind: 'pond', targetId: b.pond2 }]);
    const accountant = await b.join('accountant');
    const stranger = await business();
    await b.owner.send(water(b.crop1, { doMgL: 2.8 }));
    const [alert] = await b.owner.of('alert');
    const ack = { type: 'alert.ack', data: { id: alert.id } };

    assert.deepEqual(await elsewhere.send(ack), ['forbidden']);
    assert.deepEqual(await accountant.send(ack), ['forbidden']);
    assert.deepEqual(await stranger.owner.send(ack), ['unknown_alert']);
    assert.deepEqual(await stranger.owner.of('alert'), []);
    assert.deepEqual(await worker.send(ack), ['applied']);
    const [seen] = await b.owner.of('alert');
    assert.notEqual(seen.ackedAt, null);
    // The first person stays recorded.
    assert.deepEqual(await b.owner.send(ack), ['applied']);
    assert.equal((await b.owner.of('alert'))[0].ackedBy, seen.ackedBy);
    const log = (await api.call('GET', '/audit', { token: b.owner.token })).body;
    assert.ok(JSON.stringify(log).includes('alert.ack'));
  });
});
