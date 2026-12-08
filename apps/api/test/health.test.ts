import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { otpSenderFromEnv } from '../src/modules/identity/otp.sender';
import { loadConfig } from '../src/shared/config';
import { startApp, testConfig } from './support';

// None of these tests needs a database.

test('GET /api/v1/health is public', async () => {
  const { app, call } = await startApp();
  try {
    assert.deepEqual(await call('GET', '/health'), { status: 200, body: { status: 'ok' } });
  } finally {
    await app.close();
  }
});

test('protected routes refuse a missing or forged token', async () => {
  const { app, call } = await startApp();
  try {
    for (const token of [undefined, 'x.y.z']) {
      const res = await call('GET', '/farms', { token });
      assert.equal(res.status, 401);
      assert.equal(res.body.code, 'UNAUTHENTICATED');
      assert.ok(res.body.message.te);
    }
  } finally {
    await app.close();
  }
});

test('invalid input names the fields', async () => {
  const { app, call } = await startApp();
  try {
    const res = await call('POST', '/auth/otp/send', { body: { mobile: '12345', tenantId: 'x' } });
    assert.equal(res.status, 400);
    assert.deepEqual(res.body.fields.sort(), ['mobile', 'tenantId']);
  } finally {
    await app.close();
  }
});

test('an oversized body is a client error', async () => {
  const { app, call } = await startApp();
  try {
    const res = await call('POST', '/auth/otp/send', { body: { mobile: 'x'.repeat(200_000) } });
    assert.equal(res.status, 413);
    assert.equal(res.body.code, 'BAD_REQUEST');
  } finally {
    await app.close();
  }
});

test('server refuses missing or placeholder secrets', () => {
  const env = { DATABASE_URL: 'postgresql://x', JWT_SECRET: 'a'.repeat(40), OTP_PEPPER: 'b'.repeat(40) };
  assert.doesNotThrow(() => loadConfig(env));
  assert.throws(() => loadConfig({ ...env, JWT_SECRET: undefined }), /JWT_SECRET/);
  assert.throws(() => loadConfig({ ...env, JWT_SECRET: 'short' }), /JWT_SECRET/);
  assert.throws(() => loadConfig({ ...env, OTP_PEPPER: `replace-me-${'x'.repeat(40)}` }), /OTP_PEPPER/);
});

test('the console and test OTP senders are development only', () => {
  const config = testConfig();
  for (const OTP_SENDER of ['console', 'test']) {
    assert.ok(otpSenderFromEnv({ ...config, nodeEnv: 'development' }, { OTP_SENDER }));
    assert.throws(() => otpSenderFromEnv({ ...config, nodeEnv: 'production' }, { OTP_SENDER }), /development/);
  }
  assert.throws(() => otpSenderFromEnv({ ...config, nodeEnv: 'development' }, {}), /OTP_SENDER/);
});
