import type { NextRequest } from 'next/server';
import { api, ApiFailure, COOKIE, route, setCookie, text, withSession } from '../../../../lib/server/api';

const UUID = /^[0-9a-f-]{36}$/i;

/** Accepts an invitation sent to the signed-in number, and opens that company. */
export const POST = (request: NextRequest) =>
  route(request, async () => {
    const { inviteId } = await text(request, 'inviteId');
    if (!UUID.test(inviteId!)) throw new ApiFailure(400, { code: 'VALIDATION_FAILED' });
    const joined = await withSession((token) =>
      api<{ tenantId: string }>(`/me/invites/${inviteId}/accept`, { method: 'POST', token }),
    );
    const chosen = await withSession((token) =>
      api<{ accessToken: string }>('/auth/tenants/switch', { method: 'POST', body: { tenantId: joined.tenantId }, token }),
    );
    await setCookie(COOKIE.access, chosen.accessToken);
    await setCookie(COOKIE.tenant, joined.tenantId);
    return { chosen: true };
  });
