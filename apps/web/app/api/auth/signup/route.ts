import type { NextRequest } from 'next/server';
import { api, ApiFailure, COOKIE, json, route, setCookie, withSession } from '../../../../lib/server/api';

/** Creates the signed-in person's company and opens it. The API checks every value. */
export const POST = (request: NextRequest) =>
  route(request, async () => {
    const { key, company } = await json(request);
    if (typeof key !== 'string' || typeof company !== 'object' || company === null) {
      throw new ApiFailure(400, { code: 'VALIDATION_FAILED' });
    }
    const made = await withSession((token) =>
      api<{ tenantId: string; accessToken: string }>('/tenants', { method: 'POST', body: company, token, idempotencyKey: key }),
    );
    await setCookie(COOKIE.access, made.accessToken);
    await setCookie(COOKIE.tenant, made.tenantId);
    return { chosen: true };
  });
