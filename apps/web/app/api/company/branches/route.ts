import type { NextRequest } from 'next/server';
import { api, json, route, withSession } from '../../../../lib/server/api';

export const POST = (request: NextRequest) =>
  route(request, async () => {
    const body = await json(request);
    return withSession((token) => api('/company/branches', { method: 'POST', body, token }));
  });
