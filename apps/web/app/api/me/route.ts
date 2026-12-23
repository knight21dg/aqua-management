import type { NextRequest } from 'next/server';
import { api, route, text, withSession } from '../../../lib/server/api';

export const dynamic = 'force-dynamic';

export const GET = (request: NextRequest) => route(request, () => withSession((token) => api('/me', { token })));

/** A person names only themself; the API takes who they are from the session. */
export const POST = (request: NextRequest) =>
  route(request, async () => {
    const { name } = await text(request, 'name');
    await withSession((token) => api('/me', { method: 'PATCH', body: { name }, token }));
    return {};
  });
