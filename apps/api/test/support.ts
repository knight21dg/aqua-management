import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { AddressInfo } from 'node:net';
import { createApp } from '../src/app';
import { Config, DEFAULTS } from '../src/shared/config';

export const APP_DATABASE_URL =
  process.env.DATABASE_URL ?? 'postgresql://aqua_app:local_app_only@127.0.0.1:5440/aquaflow';

export function testConfig(otp: Partial<Config['otp']> = {}): Config {
  return {
    ...DEFAULTS,
    nodeEnv: 'test',
    databaseUrl: APP_DATABASE_URL,
    jwtSecret: randomBytes(32).toString('hex'),
    otpPepper: randomBytes(32).toString('hex'),
    // Lets each test present its own client address.
    trustProxyHops: 1,
    otp: { ...DEFAULTS.otp, resendCooldownSeconds: 0, ...otp },
  };
}

// Random numbers and addresses so that reruns against the same database do not hit old rate limits.
export const randomMobile = () => `+919${randomInt(0, 1_000_000_000).toString().padStart(9, '0')}`;
export const randomIp = () => `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`;

export async function startApp(config = testConfig()) {
  const messages: { mobile: string; message: string }[] = [];
  const codes = new Map<string, string>();
  const app = await createApp({
    config,
    otpSender: { send: async (mobile, code) => void codes.set(mobile, code) },
    alertSender: { send: async (mobile, message) => void messages.push({ mobile, message }) },
  });
  await app.listen(0);
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}/api/v1`;

  async function call(
    method: string,
    path: string,
    options: { body?: unknown; token?: string; headers?: Record<string, string>; ip?: string } = {},
  ) {
    const res = await fetch(base + path, {
      method,
      headers: {
        'content-type': 'application/json',
        'x-forwarded-for': options.ip ?? randomIp(),
        ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
        ...options.headers,
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  }

  async function login(mobile = randomMobile()) {
    await call('POST', '/auth/otp/send', { body: { mobile } });
    const res = await call('POST', '/auth/otp/verify', {
      body: { mobile, code: codes.get(mobile), deviceId: randomUUID() },
    });
    if (res.status !== 200) throw new Error(`login failed: ${res.status}`);
    return {
      mobile,
      access: res.body.accessToken as string,
      refresh: res.body.refreshToken as string,
      userId: res.body.user.id as string,
    };
  }

  return { app, base, call, codes, messages, login, config };
}
