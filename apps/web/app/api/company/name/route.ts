import type { NextRequest } from 'next/server';
import { api, route, text, withSession } from '../../../../lib/server/api';

export const dynamic = 'force-dynamic';

export const POST = (request: NextRequest) =>
  route(request, async () => {
    const { name } = await text(request, 'name');
    await withSession((token) => api('/company', { method: 'PATCH', body: { name }, token }));
    return {};
  });
