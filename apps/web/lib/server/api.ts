/**
 * The web server is the only part that talks to the API and the only part that sees tokens. They live in
 * httpOnly cookies, so page code cannot read them.
 */
import { cookies, headers } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { sameOrigin, singleFlight, visitorAddress } from './security';

const API = process.env.AQUAFLOW_API_URL ?? 'http://127.0.0.1:3100/api/v1';
const SESSION_SECONDS = 30 * 86_400;
export const COOKIE = { access: 'aq_access', refresh: 'aq_refresh', tenant: 'aq_tenant', device: 'aq_device' };

export class ApiFailure extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(`API ${status}`);
  }
}

export interface Call {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  token?: string;
  /** Lets a request be repeated without doing the work twice. */
  idempotencyKey?: string;
}

export async function api<T>(path: string, call: Call = {}): Promise<T> {
  // The API limits requests per address. Without this every visitor would count as the web server.
  const visitor = visitorAddress((await headers()).get('x-forwarded-for'), process.env.AQUAFLOW_TRUST_PROXY);
  const response = await fetch(`${API}${path}`, {
    method: call.method ?? 'GET',
    headers: {
      ...(call.body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(call.token ? { authorization: `Bearer ${call.token}` } : {}),
      ...(visitor ? { 'x-forwarded-for': visitor } : {}),
      ...(call.idempotencyKey ? { 'idempotency-key': call.idempotencyKey } : {}),
    },
    body: call.body === undefined ? undefined : JSON.stringify(call.body),
    cache: 'no-store',
    signal: AbortSignal.timeout(20_000),
  });
  if (response.status === 204) return undefined as T;
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new ApiFailure(response.status, body);
  return body as T;
}

export async function setCookie(name: string, value: string) {
  (await cookies()).set(name, value, {
    httpOnly: true,
    sameSite: 'strict',
    // Browsers accept secure cookies on http://localhost, so this holds for local runs too.
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_SECONDS,
  });
}

export async function clearSession() {
  const jar = await cookies();
  for (const name of [COOKIE.access, COOKIE.refresh, COOKIE.tenant]) jar.delete(name);
}

interface Tokens {
  accessToken: string;
  refreshToken: string;
  tenantId: string | null;
}

const once = singleFlight<Tokens>(20_000);

/** Calls `work` with a valid access token, refreshing it once if it has expired. */
export async function withSession<T>(work: (token: string) => Promise<T>): Promise<T> {
  const jar = await cookies();
  const access = jar.get(COOKIE.access)?.value;
  const refresh = jar.get(COOKIE.refresh)?.value;
  const tenantId = jar.get(COOKIE.tenant)?.value;
  if (!refresh) throw new ApiFailure(401, { code: 'UNAUTHENTICATED' });
  if (access) {
    try {
      return await work(access);
    } catch (error) {
      if (!(error instanceof ApiFailure) || error.status !== 401) throw error;
    }
  }
  let tokens: Tokens;
  try {
    tokens = await once(refresh, () =>
      api<Tokens>('/auth/refresh', { method: 'POST', body: { refreshToken: refresh, tenantId } }),
    );
  } catch (error) {
    // Only a refusal ends the session; an unreachable API does not.
    if (error instanceof ApiFailure && error.status === 401) await clearSession();
    throw error;
  }
  await setCookie(COOKIE.access, tokens.accessToken);
  await setCookie(COOKIE.refresh, tokens.refreshToken);
  return work(tokens.accessToken);
}

const NO_STORE = { 'cache-control': 'no-store' };

/** Wraps a route: same-origin check for changes, API errors passed through, nothing cached. */
export async function route(request: NextRequest, work: () => Promise<unknown>): Promise<NextResponse> {
  if (request.method !== 'GET') {
    const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
    if (!sameOrigin(request.headers.get('origin'), host)) {
      return NextResponse.json({ code: 'FORBIDDEN' }, { status: 403, headers: NO_STORE });
    }
  }
  try {
    return NextResponse.json((await work()) ?? {}, { headers: NO_STORE });
  } catch (error) {
    if (error instanceof ApiFailure) {
      return NextResponse.json(error.body ?? { code: 'INTERNAL' }, { status: error.status, headers: NO_STORE });
    }
    // The message could contain request values, so only the kind of error is logged.
    console.error(`API call failed: ${(error as Error).name}`);
    return NextResponse.json({ code: 'UNREACHABLE' }, { status: 502, headers: NO_STORE });
  }
}

/** The whole JSON body of a request, for routes whose values are not all text. The API checks each of them. */
export const json = async (request: NextRequest): Promise<Record<string, unknown>> => {
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new ApiFailure(400, { code: 'VALIDATION_FAILED' });
  }
  return body as Record<string, unknown>;
};

export const text = async (request: NextRequest, ...keys: string[]): Promise<Record<string, string>> => {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  return Object.fromEntries(keys.map((k) => [k, typeof body?.[k] === 'string' ? (body[k] as string) : '']));
};
