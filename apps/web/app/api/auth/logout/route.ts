import type { NextRequest } from 'next/server';
import { api, clearSession, route, withSession } from '../../../../lib/server/api';

/** The cookies are cleared even when the API cannot be told. */
export const POST = (request: NextRequest) =>
  route(request, async () => {
    try {
      await withSession((token) => api('/auth/logout', { method: 'POST', token }));
    } finally {
      await clearSession();
    }
  });
