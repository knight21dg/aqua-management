import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { randomMobile, startApp } from './support';

let api: Awaited<ReturnType<typeof startApp>>;
before(async () => {
  api = await startApp();
});
after(async () => {
  await api.app.close();
});

const day = (ahead = 0) => new Date(Date.now() + 5.5 * 3_600_000 + ahead * 86_400_000).toISOString().slice(0, 10);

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
  const pull = async () => (await api.call('GET', '/sync/pull?cursor=0', { token })).body;
  const of = async (entity: string) =>
    ((await pull()).changes as { entity: string; data: any }[]).filter((c) => c.entity === entity).map((c) => c.data);
  return { token, send, pull, of };
}

/** One farm with two ponds, a low-oxygen alert on the first, and a way to add people. */
async function business() {
  const me = await api.login(randomMobile());
  const signup = await api.call('POST', '/tenants', {
    token: me.access,
    headers: { 'idempotency-key': randomUUID() },
    body: { companyName: 'Visit Aqua', farmName: 'North', ponds: [{ areaM2: 4000 }, { areaM2: 5000 }] },
  });
  const owner = { ...client(signup.body.accessToken), userId: me.userId };
  const [pond1, pond2] = (await owner.of('pond')).map((p) => p.id as string) as [string, string];
  const cropId = randomUUID();
  await owner.send(
    { type: 'crop.start', data: { id: cropId, pondId: pond1, species: 'vannamei', startDate: day(), stocking: { date: day(), plCount: 1000 } } },
    {
      type: 'record.create',
      data: { id: randomUUID(), cropId, type: 'water', localDate: day(), occurredAt: new Date().toISOString(), data: { session: 'other', doMgL: 2 } },
    },
  );
  const [alert] = await owner.of('alert');

  async function join(role: string, scopes: Scope[] = [{ kind: 'company' }]) {
    const mobile = randomMobile();
    const invite = await api.call('POST', '/invites', { token: owner.token, body: { mobile, role, scopes } });
    const person = await api.login(mobile);
    await api.call('POST', `/me/invites/${invite.body.id}/accept`, { token: person.access });
    const switched = await api.call('POST', '/auth/tenants/switch', { token: person.access, body: { tenantId: signup.body.tenantId } });
    const members = (await api.call('GET', '/members', { token: owner.token })).body.members;
    return { ...client(switched.body.accessToken), userId: person.userId, mobile, memberId: members.find((m: any) => m.mobile === mobile).id as string };
  }
  return { owner, join, pond1, pond2, alertId: alert.id as string };
}

const plan = (pondId: string, personId: string, extra: object = {}, id: string = randomUUID()) => ({
  type: 'visit.plan',
  data: { id, pondId, personId, reason: 'Low oxygen', startDate: day(), days: 3, every: 1, ...extra },
});
const done = (id: string, extra: object = {}) => ({
  type: 'visit.done',
  data: { id, date: day(), found: 'Two aerators were off', advice: 'Run all at night', doneAt: new Date().toISOString(), ...extra },
});

test('an alert becomes a plan, is visited, extended and closed', async () => {
  const b = await business();
  const tech = await b.join('technician');
  const id = randomUUID();
  assert.deepEqual(
    await tech.send(
      plan(b.pond1, tech.userId, { alertId: b.alertId }, id),
      // The same problem is not planned twice.
      plan(b.pond1, tech.userId, { alertId: b.alertId }),
      // An alert belongs to its own pond.
      plan(b.pond2, tech.userId, { alertId: b.alertId }),
      done(id),
      done(id, { date: day(5) }),
      done(id, { date: day(-1) }),
      { type: 'visit.extend', data: { id, days: 3 } },
      { type: 'visit.extend', data: { id, days: 5 } },
    ),
    ['applied', 'visit_exists', 'unknown_alert', 'applied', 'future_date', 'invalid', 'invalid', 'applied'],
  );
  const [seen] = await b.owner.of('visit');
  assert.equal(seen.days, 5);
  assert.equal(seen.person.role, 'technician');
  assert.equal(seen.done[0].found, 'Two aerators were off');
  assert.equal(seen.done[0].date, day());

  // Planning leaves the alert as it was: only a reading within range clears it.
  assert.equal((await b.owner.of('alert'))[0].clearedAt, null);

  // Someone else cannot write over it; whoever wrote it can.
  assert.deepEqual(await b.owner.send(done(id, { found: 'Nothing' })), ['visit_done']);
  assert.deepEqual(await tech.send(done(id, { found: 'Three aerators were off' })), ['applied']);

  const close = (outcome: string) => ({ type: 'visit.close', data: { id, outcome, date: day() } });
  assert.deepEqual(await b.owner.send(close('solved'), close('solved'), close('cancelled'), { type: 'visit.extend', data: { id, days: 9 } }), [
    'applied',
    'applied',
    'visit_closed',
    'visit_closed',
  ]);
  const [after] = await tech.of('visit');
  assert.equal(after.status, 'solved');
  assert.equal(after.closedOn, day());
  assert.equal(after.done[0].found, 'Three aerators were off');
  // The alert can be planned for again.
  assert.deepEqual(await tech.send(plan(b.pond1, tech.userId, { alertId: b.alertId })), ['applied']);

  const audit = (await api.call('GET', '/audit', { token: b.owner.token })).body.entries as { action: string }[];
  for (const action of ['visit.plan', 'visit.done', 'visit.extend', 'visit.close']) {
    assert.ok(audit.some((e) => e.action === action), action);
  }
});

test('a worker gets only the visits given to them, and cannot plan', async () => {
  const b = await business();
  const worker = await b.join('worker', [{ kind: 'pond', targetId: b.pond1 }]);
  const mine = randomUUID();
  const other = randomUUID();
  assert.deepEqual(
    await b.owner.send(
      plan(b.pond1, worker.userId, {}, mine),
      plan(b.pond1, b.owner.userId, {}, other),
      // The worker does not work at that pond.
      plan(b.pond2, worker.userId),
      plan(b.pond1, randomUUID()),
    ),
    ['applied', 'applied', 'person_no_access', 'person_no_access'],
  );
  assert.deepEqual((await worker.of('visit')).map((v) => v.id), [mine]);
  assert.deepEqual(
    await worker.send(
      done(mine),
      done(other),
      plan(b.pond1, worker.userId),
      { type: 'visit.extend', data: { id: mine, days: 9 } },
      { type: 'visit.close', data: { id: mine, outcome: 'solved', date: day() } },
    ),
    ['applied', 'forbidden', 'forbidden', 'forbidden', 'forbidden'],
  );
  assert.equal((await worker.pull()).visitors, undefined);
});

test('planners get the people they can send, without numbers; books and store see nothing', async () => {
  const b = await business();
  const supervisor = await b.join('supervisor', [{ kind: 'pond', targetId: b.pond2 }]);
  const worker = await b.join('worker', [{ kind: 'pond', targetId: b.pond1 }]);
  const accountant = await b.join('accountant');
  const store = await b.join('storekeeper');
  await b.owner.send(plan(b.pond1, worker.userId), plan(b.pond2, supervisor.userId));

  const all = (await b.owner.pull()).visitors as { id: string; ponds: string[] }[];
  assert.deepEqual(all.map((v) => v.id).sort(), [b.owner.userId, supervisor.userId, worker.userId].sort());
  assert.ok(!JSON.stringify(all).includes(worker.mobile));
  // A supervisor of one pond is told of nobody who works only elsewhere, and of no other pond.
  const near = (await supervisor.pull()).visitors as { id: string; ponds: string[] }[];
  assert.deepEqual(near.map((v) => v.id).sort(), [b.owner.userId, supervisor.userId].sort());
  assert.ok(near.every((v) => v.ponds.length === 1 && v.ponds[0] === b.pond2));
  assert.deepEqual((await supervisor.of('visit')).map((v) => v.pondId), [b.pond2]);
  assert.deepEqual(await supervisor.send(plan(b.pond1, supervisor.userId)), ['forbidden']);

  for (const person of [accountant, store]) {
    assert.deepEqual(await person.of('visit'), []);
    assert.equal((await person.pull()).visitors, undefined);
    assert.deepEqual(await person.send(plan(b.pond1, b.owner.userId)), ['forbidden']);
  }
  // Someone removed can no longer be sent.
  await api.call('DELETE', `/members/${worker.memberId}`, { token: b.owner.token });
  assert.deepEqual(await b.owner.send(plan(b.pond1, worker.userId)), ['person_no_access']);
});

test('another company sees and changes nothing', async () => {
  const a = await business();
  const b = await business();
  const id = randomUUID();
  await a.owner.send(plan(a.pond1, a.owner.userId, {}, id));
  assert.deepEqual(await b.owner.of('visit'), []);
  assert.deepEqual(await b.owner.send(done(id), plan(a.pond1, b.owner.userId), plan(b.pond1, a.owner.userId), plan(b.pond1, b.owner.userId, {}, id)), [
    'unknown_visit',
    'unknown_pond',
    'person_no_access',
    'conflict',
  ]);
});
