import type { NextRequest } from 'next/server';
import { OP_TYPES, Op } from '../../../lib/ops';
import { api, ApiFailure, route, withSession } from '../../../lib/server/api';

const MAX_OPS = 10;

function checked(body: unknown): Op[] {
  const ops = (body as { ops?: unknown } | null)?.ops;
  const fits = (o: Partial<Op> | null) =>
    typeof o?.opId === 'string' &&
    (OP_TYPES as readonly string[]).includes(o.type ?? '') &&
    typeof o.data === 'object' &&
    o.data !== null;
  if (!Array.isArray(ops) || !ops.length || ops.length > MAX_OPS || !ops.every(fits)) {
    throw new ApiFailure(400, { code: 'VALIDATION_FAILED' });
  }
  return (ops as Op[]).map(({ opId, type, data }) => ({ opId, type, data }));
}

/** Sends changes the same way the phone does. The API decides whether this person may make them. */
export const POST = (request: NextRequest) =>
  route(request, async () => {
    const ops = checked(await request.json().catch(() => null));
    return withSession((token) => api('/sync/push', { method: 'POST', body: { ops }, token }));
  });
