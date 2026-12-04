import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
import { api, clearSession, COOKIE, route, setCookie, text } from '../../../../lib/server/api';

interface Verified {
  accessToken: string;
  refreshToken: string;
  companies: { tenantId: string; name: string }[];
  invites: { id: string; company: string; role: string }[];
  admin: boolean;
}

/** Signs in. With exactly one company it is chosen at once; tokens stay in cookies. */
export const POST = (request: NextRequest) =>
  route(request, async () => {
    const { mobile, code } = await text(request, 'mobile', 'code');
    const deviceId = (await cookies()).get(COOKIE.device)?.value ?? `web-${randomUUID()}`;
    const me = await api<Verified>('/auth/otp/verify', { method: 'POST', body: { mobile, code, deviceId } });
    await clearSession();
    await setCookie(COOKIE.device, deviceId);
    await setCookie(COOKIE.access, me.accessToken);
    await setCookie(COOKIE.refresh, me.refreshToken);

    // With an invitation waiting, the person chooses.
    const only = me.companies.length === 1 && !me.invites.length ? me.companies[0]! : null;
    if (only) {
      const chosen = await api<{ accessToken: string }>('/auth/tenants/switch', {
        method: 'POST',
        body: { tenantId: only.tenantId },
        token: me.accessToken,
      });
      await setCookie(COOKIE.access, chosen.accessToken);
      await setCookie(COOKIE.tenant, only.tenantId);
    }
    return {
      chosen: only !== null,
      companies: me.companies.map(({ tenantId, name }) => ({ tenantId, name })),
      invites: me.invites,
      admin: me.admin,
    };
  });
