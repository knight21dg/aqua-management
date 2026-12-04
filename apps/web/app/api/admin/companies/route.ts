import type { NextRequest } from 'next/server';
import { api, route, withSession } from '../../../../lib/server/api';

export const dynamic = 'force-dynamic';

/** The API answers only Knight21 staff. */
export const GET = (request: NextRequest) =>
  route(request, () => withSession((token) => api('/admin/companies', { token })));
