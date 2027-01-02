import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { startApp } from './support';

test('farms, ponds and products are renamed, and a person names themself', async () => {
  const { app, call, login } = await startApp();
  try {
    const company = async (name: string) => {
      const owner = await login();
      const made = await call('POST', '/tenants', {
        token: owner.access,
        headers: { 'idempotency-key': randomUUID() },
        body: { companyName: name, farmName: 'Farm', ponds: [{ areaM2: 4047 }] },
      });
      const token = made.body.accessToken as string;
      const rows = async (entity: string) =>
        (await call('GET', '/sync/pull?cursor=0', { token })).body.changes.filter((c: any) => c.entity === entity).map((c: any) => c.data);
      const push = async (type: string, data: object) =>
        (await call('POST', '/sync/push', { token, body: { ops: [{ opId: randomUUID(), type, data }] } })).body.results[0];
      return { token, rows, push, mobile: owner.mobile };
    };
    const a = await company('Rename A');
    const b = await company('Rename B');
    const farm = (await a.rows('farm'))[0];
    const pond = (await a.rows('pond'))[0];
    const product = randomUUID();
    await a.push('product.create', { id: product, name: 'Feed', type: 'feed', unit: 'kg' });

    assert.equal((await a.push('farm.update', { id: farm.id, name: ' North ', place: 'Bhimavaram' })).status, 'applied');
    assert.equal((await a.push('pond.update', { id: pond.id, name: 'East pond', areaM2: 8094 })).status, 'applied');
    assert.equal((await a.push('product.update', { id: product, name: 'Grower feed' })).status, 'applied');
    assert.equal((await a.rows('farm'))[0].name, 'North');
    const changed = (await a.rows('pond'))[0];
    assert.deepEqual([changed.name, Number(changed.areaM2)], ['East pond', 8094]);
    assert.equal((await a.rows('product'))[0].name, 'Grower feed');
    assert.equal((await a.push('farm.update', { id: farm.id, name: '   ' })).status, 'rejected');
    assert.equal((await a.push('pond.update', { id: pond.id })).status, 'rejected');

    // Another company's rows stay out of reach.
    for (const [type, data] of [
      ['farm.update', { id: farm.id, name: 'Taken' }],
      ['pond.update', { id: pond.id, name: 'Taken' }],
      ['product.update', { id: product, name: 'Taken' }],
    ] as const) {
      assert.equal((await b.push(type, data)).status, 'rejected', type);
    }
    assert.equal((await a.rows('farm'))[0].name, 'North');

    assert.equal((await call('PATCH', '/me', { token: a.token, body: { name: '  ' } })).status, 400);
    assert.equal((await call('PATCH', '/me', { token: a.token, body: { name: ' Ravi ' } })).status, 204);
    const members = (await call('GET', '/members', { token: a.token })).body.members;
    assert.equal(members[0].name, 'Ravi');
    const log = (await call('GET', '/audit', { token: a.token })).body.entries;
    assert.ok(log.some((e: any) => e.action === 'pond.update' && e.name === 'Ravi'));

    assert.equal((await call('PATCH', '/company', { token: a.token, body: { name: '  ' } })).status, 400);
    assert.equal((await call('PATCH', '/company', { token: a.token, body: { name: 'New name' } })).status, 204);
    assert.equal((await call('GET', '/company', { token: a.token })).body.name, 'New name');
    assert.equal((await call('GET', '/company', { token: b.token })).body.name, 'Rename B');

    // A person sees their own devices and can sign out one of them, never another person's.
    const phone = await login(a.mobile);
    const devices = async (token: string) => (await call('GET', '/me/devices', { token })).body.devices as any[];
    const own = await devices(a.token);
    assert.equal(own.length, 2);
    assert.deepEqual(own.map((d) => d.current), [true, false]);
    assert.ok(!JSON.stringify(own).includes('deviceId'));
    assert.equal((await devices(b.token)).length, 1);
    assert.equal((await call('DELETE', `/me/devices/${own[1].id}`, { token: b.token })).status, 404);
    assert.equal((await call('GET', '/me', { token: phone.access })).status, 200);
    assert.equal((await call('DELETE', `/me/devices/${own[1].id}`, { token: a.token })).status, 204);
    assert.equal((await call('GET', '/me', { token: phone.access })).status, 401);
    assert.equal((await devices(a.token)).length, 1);

    // Signing out everywhere ends this person's sessions and no one else's.
    assert.equal((await call('POST', '/auth/logout-all', { token: a.token })).status, 204);
    assert.equal((await call('GET', '/me', { token: a.token })).status, 401);
    assert.equal((await call('GET', '/me', { token: b.token })).status, 200);
  } finally {
    await app.close();
  }
});
