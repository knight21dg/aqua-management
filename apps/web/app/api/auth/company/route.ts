import type { NextRequest } from 'next/server';
import { api, COOKIE, route, setCookie, text, withSession } from '../../../../lib/server/api';

export const POST = (request: NextRequest) =>
  route(request, async () => {
    const { tenantId } = await text(request, 'tenantId');
    const chosen = await withSession((token) =>
      api<{ accessToken: string }>('/auth/tenants/switch', { method: 'POST', body: { tenantId }, token }),
    );
    await setCookie(COOKIE.access, chosen.accessToken);
    await setCookie(COOKIE.tenant, tenantId);
    return { chosen: true };
  });
