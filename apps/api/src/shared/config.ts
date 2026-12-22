export interface Config {
  nodeEnv: string;
  databaseUrl: string;
  jwtSecret: string;
  otpPepper: string;
  /** Number of reverse proxies in front of the API. 0 means the socket address is the client. */
  trustProxyHops: number;
  accessTtlSeconds: number;
  sessionTtlDays: number;
  /** How long a used refresh token may be sent again while its replacement is unused. */
  refreshGraceSeconds: number;
  /** Requests one client address may make in a minute, over the whole API. */
  requestsPerMinutePerIp: number;
  otp: {
    ttlSeconds: number;
    maxAttempts: number;
    resendCooldownSeconds: number;
    maxPerMobilePerHour: number;
    maxPerIpPerHour: number;
    maxGuessesPerMobilePerDay: number;
    /** Codes sent to all numbers together in 24 hours: a ceiling on the SMS bill. */
    maxSendsPerDay: number;
  };
}

export const CONFIG = Symbol('CONFIG');

export const DEFAULTS = {
  accessTtlSeconds: 15 * 60,
  sessionTtlDays: 30,
  refreshGraceSeconds: 60,
  requestsPerMinutePerIp: 300,
  otp: { ttlSeconds: 300, maxAttempts: 5, resendCooldownSeconds: 30, maxPerMobilePerHour: 5, maxPerIpPerHour: 30, maxGuessesPerMobilePerDay: 20, maxSendsPerDay: 2000 },
} as const;

function required(env: NodeJS.ProcessEnv, name: string): string {
  const value = env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

function secret(env: NodeJS.ProcessEnv, name: string): string {
  const value = required(env, name);
  if (value.length < 32 || value.includes('replace-me')) {
    throw new Error(`${name} must be a random value of at least 32 characters`);
  }
  return value;
}

/** No secret has a default: a missing or placeholder value stops the server. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const hops = Number(env.TRUST_PROXY_HOPS ?? 0);
  if (!Number.isInteger(hops) || hops < 0) throw new Error('TRUST_PROXY_HOPS must be a whole number');
  const limit = Number(env.RATE_LIMIT_PER_MINUTE ?? DEFAULTS.requestsPerMinutePerIp);
  if (!Number.isInteger(limit) || limit < 1) throw new Error('RATE_LIMIT_PER_MINUTE must be a whole number above 0');
  const daily = Number(env.SMS_DAILY_LIMIT ?? DEFAULTS.otp.maxSendsPerDay);
  if (!Number.isInteger(daily) || daily < 1) throw new Error('SMS_DAILY_LIMIT must be a whole number above 0');
  return {
    ...DEFAULTS,
    otp: { ...DEFAULTS.otp, maxSendsPerDay: daily },
    requestsPerMinutePerIp: limit,
    nodeEnv: env.NODE_ENV ?? 'production',
    databaseUrl: required(env, 'DATABASE_URL'),
    jwtSecret: secret(env, 'JWT_SECRET'),
    otpPepper: secret(env, 'OTP_PEPPER'),
    trustProxyHops: hops,
  };
}
