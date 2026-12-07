import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startApp, testConfig } from './support';

// None of these tests needs a database.

test('every answer carries the security headers and hides the framework', async () => {
  const { app, base } = await startApp();
  try {
    const res = await fetch(base + '/health');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.ok(res.headers.get('content-security-policy')?.includes("default-src 'none'"));
    assert.equal(res.headers.get('x-powered-by'), null);
    assert.equal(res.headers.get('strict-transport-security'), null, 'only in production');
  } finally {
    await app.close();
  }
});

test('one address is refused after its limit, another is not, and health checks are not counted', async () => {
  const { app, call } = await startApp({ ...testConfig(), requestsPerMinutePerIp: 3 });
  try {
    for (let i = 0; i < 3; i++) assert.equal((await call('GET', '/farms', { ip: '10.9.9.9' })).status, 401);
    const refused = await call('GET', '/farms', { ip: '10.9.9.9' });
    assert.equal(refused.status, 429);
    assert.equal(refused.body.code, 'TOO_MANY_REQUESTS');
    assert.ok(refused.body.message.te && refused.body.message.en);
    assert.equal((await call('GET', '/farms', { ip: '10.8.8.8' })).status, 401);
    for (let i = 0; i < 5; i++) assert.equal((await call('GET', '/health', { ip: '10.9.9.9' })).status, 200);
  } finally {
    await app.close();
  }
});

test('the limit must be a whole number above zero', () => {
  const env = { DATABASE_URL: 'x', JWT_SECRET: 'a'.repeat(40), OTP_PEPPER: 'b'.repeat(40) };
  assert.equal(require('../src/shared/config').loadConfig({ ...env, RATE_LIMIT_PER_MINUTE: '50' }).requestsPerMinutePerIp, 50);
  for (const bad of ['0', '-1', 'abc', '1.5']) {
    assert.throws(() => require('../src/shared/config').loadConfig({ ...env, RATE_LIMIT_PER_MINUTE: bad }), /RATE_LIMIT_PER_MINUTE/);
  }
});
