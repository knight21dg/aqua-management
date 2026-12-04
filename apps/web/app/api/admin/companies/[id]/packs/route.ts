import type { NextRequest } from 'next/server';
import { api, ApiFailure, json, route, withSession } from '../../../../../../lib/server/api';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const POST = (request: NextRequest, context: { params: Promise<{ id: string }> }) =>
  route(request, async () => {
    const { id } = await context.params;
    if (!UUID.test(id)) throw new ApiFailure(400, { code: 'BAD_REQUEST' });
    const body = await json(request);
    return withSession((token) => api(`/admin/companies/${id}/packs`, { method: 'POST', body, token }));
  });
