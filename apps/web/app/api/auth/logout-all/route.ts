import type { NextRequest } from 'next/server';
import { api, clearSession, route, withSession } from '../../../../lib/server/api';

/** Unlike signing out here, this must not look done unless the server ended the other sessions. */
export const POST = (request: NextRequest) =>
  route(request, async () => {
    await withSession((token) => api('/auth/logout-all', { method: 'POST', token }));
    await clearSession();
    return {};
  });
