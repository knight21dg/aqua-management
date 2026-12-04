import type { NextRequest } from 'next/server';
import { api, json, route, withSession } from '../../../../lib/server/api';

export const PUT = (request: NextRequest) =>
  route(request, async () => {
    const body = await json(request);
    return withSession((token) => api('/company/business-types', { method: 'PUT', body, token }));
  });
