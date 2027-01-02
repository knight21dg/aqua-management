import type { NextRequest } from 'next/server';
import { api, route, text, withSession } from '../../../../lib/server/api';

export const dynamic = 'force-dynamic';

export const GET = (request: NextRequest) => route(request, () => withSession((token) => api('/me/devices', { token })));

/** Signs out one device. The API accepts only the person's own. */
export const POST = (request: NextRequest) =>
  route(request, async () => {
    const { id } = await text(request, 'id');
    await withSession((token) => api(`/me/devices/${encodeURIComponent(id!)}`, { method: 'DELETE', token }));
    return {};
  });
