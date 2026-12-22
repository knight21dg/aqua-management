import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { startApp } from './support';

test('an entry says who made it, without their whole number', async () => {
  const { app, call, login } = await startApp();
  try {
    const owner = await login();
    const company = await call('POST', '/tenants', {
      token: owner.access,
      headers: { 'idempotency-key': randomUUID() },
      body: { companyName: 'Authors', farmName: 'Farm', ponds: [{ areaM2: 4047 }] },
    });
    const token = company.body.accessToken as string;
    const pull = async () => (await call('GET', '/sync/pull?cursor=0', { token })).body;
    const pondId = (await pull()).changes.find((c: any) => c.entity === 'pond').data.id;
    const cropId = randomUUID();
    const day = new Date().toISOString().slice(0, 10);
    const pushed = await call('POST', '/sync/push', {
      token,
      body: {
        ops: [
          { opId: randomUUID(), type: 'crop.start', data: { id: cropId, pondId, species: 'vannamei', startDate: day } },
          {
            opId: randomUUID(),
            type: 'record.create',
            data: { id: randomUUID(), cropId, type: 'mortality', localDate: day, occurredAt: new Date().toISOString(), data: { count: 1 } },
          },
        ],
      },
    });
    assert.deepEqual(pushed.body.results.map((r: any) => r.status), ['applied', 'applied']);
    const record = (await pull()).changes.find((c: any) => c.entity === 'record').data;
    assert.deepEqual(record.author, { name: null, role: 'owner', ref: owner.mobile.slice(-4) });
    assert.ok(!JSON.stringify(record).includes(owner.mobile));
  } finally {
    await app.close();
  }
});
