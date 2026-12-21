import 'reflect-metadata';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import { PrismaClient } from '@prisma/client';
import { withTenant, withUser } from '../src/shared/tenancy';
import { APP_DATABASE_URL, randomIp, randomMobile, startApp, testConfig } from './support';

const prisma = new PrismaClient({ datasourceUrl: APP_DATABASE_URL });
let api: Awaited<ReturnType<typeof startApp>>;

const company = (name = 'Ravi Aqua') => ({
  companyName: name,
  farmName: 'Main farm',
  species: 'vannamei',
  ponds: [{ areaM2: 4046.86 }, { name: 'North', areaM2: 8000 }, { areaM2: 2000 }],
});

const signUp = (token: string, body: unknown = company(), key: string = randomUUID()) =>
  api.call('POST', '/tenants', { token, body, headers: { 'idempotency-key': key } });

const wrong = (code: string) => (code === '000000' ? '111111' : '000000');

before(async () => {
  api = await startApp();
});

after(async () => {
  await api.app.close();
  await prisma.$disconnect();
});

describe('OTP login', () => {
  const verify = (mobile: string, code: string | undefined) =>
    api.call('POST', '/auth/otp/verify', { body: { mobile, code, deviceId: 'test-device-1' } });
  const send = (mobile: string) => api.call('POST', '/auth/otp/send', { body: { mobile } });

  test('first login creates the user; the code is stored only as a hash', async () => {
    const mobile = randomMobile();
    assert.equal((await send(mobile.slice(3))).status, 202); // 10 digits are accepted
    const code = api.codes.get(mobile)!;
    const stored = await prisma.otpChallenge.findFirstOrThrow({ where: { mobile } });
    assert.ok(!stored.codeHash.includes(code));

    const res = await verify(mobile, code);
    assert.equal(res.status, 200);
    assert.equal(res.body.user.mobile, mobile);
    assert.equal(res.body.user.language, 'te');
    assert.deepEqual(res.body.companies, []);
    const token = await prisma.refreshToken.findUnique({ where: { tokenHash: res.body.refreshToken } });
    assert.equal(token, null);
  });

  test('a code works once, even when submitted twice at the same moment', async () => {
    const mobile = randomMobile();
    await send(mobile);
    const code = api.codes.get(mobile);
    const results = await Promise.all([verify(mobile, code), verify(mobile, code)]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 401]);
    assert.equal((await verify(mobile, code)).status, 401);
    assert.equal(await prisma.user.count({ where: { mobile } }), 1);
  });

  test('five wrong guesses lock the code, including for the right answer', async () => {
    const mobile = randomMobile();
    await send(mobile);
    const code = api.codes.get(mobile)!;
    for (let i = 0; i < 5; i++) assert.equal((await verify(mobile, wrong(code))).status, 401);
    assert.equal((await verify(mobile, code)).status, 401);
  });

  test('new codes do not give wrong guesses without end', async () => {
    const limited = await startApp(testConfig({ maxGuessesPerMobilePerDay: 6 }));
    try {
      const mobile = randomMobile();
      const post = () => limited.call('POST', '/auth/otp/send', { body: { mobile } });
      const guess = (code: string) =>
        limited.call('POST', '/auth/otp/verify', { body: { mobile, code, deviceId: 'test-device-1' } });
      await post();
      for (let i = 0; i < 5; i++) assert.equal((await guess(wrong(limited.codes.get(mobile)!))).status, 401);
      assert.equal((await post()).status, 202);
      assert.equal((await guess(wrong(limited.codes.get(mobile)!))).status, 401);
      assert.equal((await guess(limited.codes.get(mobile)!)).status, 429);
      assert.equal((await post()).status, 429);
    } finally {
      await limited.app.close();
    }
  });

  test('an expired code is refused', async () => {
    const mobile = randomMobile();
    await send(mobile);
    await prisma.otpChallenge.updateMany({ where: { mobile }, data: { expiresAt: new Date(Date.now() - 1000) } });
    assert.equal((await verify(mobile, api.codes.get(mobile))).status, 401);
  });

  test('only the newest code works', async () => {
    const mobile = randomMobile();
    await send(mobile);
    const first = api.codes.get(mobile)!;
    await send(mobile);
    const second = api.codes.get(mobile)!;
    if (first !== second) assert.equal((await verify(mobile, first)).status, 401);
    assert.equal((await verify(mobile, second)).status, 200);
  });

  test('hourly limit per number holds under concurrent requests', async () => {
    const mobile = randomMobile();
    const results = await Promise.all(Array.from({ length: 8 }, () => send(mobile)));
    assert.equal(results.filter((r) => r.status === 202).length, 5);
    assert.equal(results.filter((r) => r.status === 429).length, 3);
  });

  test('resend cooldown and per-address limit', async () => {
    const strict = await startApp(testConfig({ resendCooldownSeconds: 30, maxPerIpPerHour: 3 }));
    try {
      const post = (mobile: string, ip: string) =>
        strict.call('POST', '/auth/otp/send', { body: { mobile }, ip });
      const mobile = randomMobile();
      assert.equal((await post(mobile, randomIp())).status, 202);
      assert.equal((await post(mobile, randomIp())).status, 429);

      const ip = randomIp();
      for (let i = 0; i < 3; i++) assert.equal((await post(randomMobile(), ip)).status, 202);
      assert.equal((await post(randomMobile(), ip)).status, 429);
    } finally {
      await strict.app.close();
    }
  });
});

describe('sessions', () => {
  const refresh = (refreshToken: string, tenantId?: string) =>
    api.call('POST', '/auth/refresh', { body: { refreshToken, tenantId } });

  /** The session is dead: neither the newest token nor an access token from it works. */
  const ended = async (latest: { body: { refreshToken: string; accessToken: string } }) => {
    assert.equal((await refresh(latest.body.refreshToken)).status, 401);
    assert.equal((await api.call('GET', '/me', { token: latest.body.accessToken })).status, 401);
  };

  test('refresh rotates the token; reusing one whose replacement was used ends the session', async () => {
    const me = await api.login();
    const second = await refresh(me.refresh);
    assert.equal(second.status, 200);
    assert.notEqual(second.body.refreshToken, me.refresh);
    const third = await refresh(second.body.refreshToken);
    assert.equal((await api.call('GET', '/me', { token: third.body.accessToken })).status, 200);

    assert.equal((await refresh(me.refresh)).status, 401);
    await ended(third);
  });

  test('a lost reply can be asked for again, and the lost token is then useless', async () => {
    const me = await api.login();
    const lost = await refresh(me.refresh);
    const retry = await refresh(me.refresh);
    const again = await refresh(me.refresh);
    assert.deepEqual([lost.status, retry.status, again.status], [200, 200, 200]);
    const next = await refresh(again.body.refreshToken);
    assert.equal(next.status, 200);

    // Somebody holding a retired token is treated as a thief.
    assert.equal((await refresh(lost.body.refreshToken)).status, 401);
    await ended(next);
  });

  test('after the grace time a used token ends the session', async () => {
    const me = await api.login();
    const second = await refresh(me.refresh);
    await prisma.refreshToken.updateMany({
      where: { tokenHash: createHash('sha256').update(me.refresh).digest('hex') },
      data: { usedAt: new Date(Date.now() - 61_000) },
    });
    assert.equal((await refresh(me.refresh)).status, 401);
    await ended(second);
  });

  test('logout takes effect at once', async () => {
    const me = await api.login();
    assert.equal((await api.call('POST', '/auth/logout', { token: me.access })).status, 204);
    assert.equal((await api.call('GET', '/me', { token: me.access })).status, 401);
    assert.equal((await refresh(me.refresh)).status, 401);
  });

  test('an expired session cannot be refreshed', async () => {
    const me = await api.login();
    await prisma.session.updateMany({ where: { userId: me.userId }, data: { expiresAt: new Date(Date.now() - 1000) } });
    assert.equal((await refresh(me.refresh)).status, 401);
    assert.equal((await api.call('GET', '/me', { token: me.access })).status, 401);
  });
});

describe('company sign-up and access', () => {
  test('creates company, owner, farm and ponds', async () => {
    const me = await api.login();
    assert.equal((await api.call('GET', '/farms', { token: me.access })).body.code, 'TENANT_REQUIRED');

    const res = await signUp(me.access, { ...company(), language: 'en' });
    assert.equal(res.status, 201);
    const farms = await api.call('GET', '/farms', { token: res.body.accessToken });
    assert.equal(farms.status, 200);
    assert.equal(farms.body.farms.length, 1);
    assert.equal(farms.body.farms[0].species, 'vannamei');
    assert.deepEqual(
      farms.body.farms[0].ponds.map((p: { name: string; areaM2: number }) => [p.name, p.areaM2]),
      [['Pond 1', 4046.86], ['North', 8000], ['Pond 3', 2000]],
    );

    const profile = await api.call('GET', '/me', { token: me.access });
    assert.equal(profile.body.user.language, 'en');
    assert.deepEqual(profile.body.companies, [
      { tenantId: res.body.tenantId, name: 'Ravi Aqua', role: 'owner' },
    ]);
  });

  test('repeating the same request creates one company', async () => {
    const me = await api.login();
    const key = randomUUID();
    const results = await Promise.all([1, 2, 3].map(() => signUp(me.access, company(), key)));
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 200, 201]);
    assert.equal(new Set(results.map((r) => r.body.tenantId)).size, 1);
    assert.equal((await api.call('GET', '/me', { token: me.access })).body.companies.length, 1);
  });

  test('rejects bad input and saves nothing', async () => {
    const me = await api.login();
    const bad = await signUp(me.access, { ...company(), companyName: '   ', ponds: [{ areaM2: -1 }] });
    assert.equal(bad.status, 400);
    assert.deepEqual(bad.body.fields.sort(), ['companyName', 'ponds.0.areaM2']);
    assert.equal((await signUp(me.access, { ...company(), tenantId: randomUUID() })).status, 400);
    assert.equal((await signUp(me.access, { ...company(), ponds: [] })).status, 400);
    const noKey = await api.call('POST', '/tenants', { token: me.access, body: company() });
    assert.deepEqual(noKey.body.fields, ['Idempotency-Key']);
    assert.equal((await api.call('GET', '/me', { token: me.access })).body.companies.length, 0);
  });

  test('another user can neither switch into nor read a company', async () => {
    const owner = await api.login();
    const theirs = (await signUp(owner.access)).body;
    const intruder = await api.login();

    const switched = await api.call('POST', '/auth/tenants/switch', {
      token: intruder.access,
      body: { tenantId: theirs.tenantId },
    });
    assert.equal(switched.status, 403);
    const refreshed = await api.call('POST', '/auth/refresh', {
      body: { refreshToken: intruder.refresh, tenantId: theirs.tenantId },
    });
    assert.equal(refreshed.body.tenantId, null);
    // The owner's company token is bound to the owner's session.
    await api.call('POST', '/auth/logout', { token: owner.access });
    assert.equal((await api.call('GET', '/farms', { token: theirs.accessToken })).status, 401);
  });

  test('each company sees only its own farms', async () => {
    const me = await api.login();
    const first = (await signUp(me.access, company('First'))).body;
    const second = (await signUp(me.access, { ...company('Second'), farmName: 'Other farm' })).body;
    const names = async (token: string) =>
      (await api.call('GET', '/farms', { token })).body.farms.map((f: { name: string }) => f.name);
    assert.deepEqual(await names(first.accessToken), ['Main farm']);
    assert.deepEqual(await names(second.accessToken), ['Other farm']);
  });

  test('removal and unknown roles lose access immediately', async () => {
    const me = await api.login();
    const mine = (await signUp(me.access)).body;
    const setMembership = (data: { roleKey?: string; revokedAt?: Date }) =>
      withTenant(prisma, mine.tenantId, (tx) => tx.membership.updateMany({ where: { userId: me.userId }, data }));

    await setMembership({ roleKey: 'nobody' });
    assert.equal((await api.call('GET', '/farms', { token: mine.accessToken })).status, 403);

    await setMembership({ roleKey: 'owner', revokedAt: new Date() });
    assert.equal((await api.call('GET', '/farms', { token: mine.accessToken })).status, 403);
    assert.deepEqual((await api.call('GET', '/me', { token: me.access })).body.companies, []);
  });

  test('the cross-company user view is read only and limited to that user', async () => {
    const a = await api.login();
    const b = await api.login();
    const aCompany = (await signUp(a.access)).body;
    await signUp(b.access);

    const seen = await withUser(prisma, a.userId, async (tx) => ({
      memberships: await tx.membership.findMany(),
      tenants: await tx.tenant.findMany(),
      farms: await tx.farm.count(),
    }));
    assert.deepEqual(seen.memberships.map((m) => m.userId), [a.userId]);
    assert.deepEqual(seen.tenants.map((t) => t.id), [aCompany.tenantId]);
    assert.equal(seen.farms, 0);

    const updated = await withUser(prisma, a.userId, (tx) => tx.membership.updateMany({ data: { roleKey: 'x' } }));
    assert.equal(updated.count, 0);
    await assert.rejects(
      withUser(prisma, a.userId, (tx) =>
        tx.membership.create({ data: { tenantId: aCompany.tenantId, userId: b.userId, roleKey: 'owner' } }),
      ),
      /row-level security/,
    );
  });
});
