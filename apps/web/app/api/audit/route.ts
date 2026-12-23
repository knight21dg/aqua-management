import type { NextRequest } from 'next/server';
import { api, route, withSession } from '../../../lib/server/api';

export const dynamic = 'force-dynamic';

/** The API allows only those who may see the audit log. */
export const GET = (request: NextRequest) => route(request, () => withSession((token) => api('/audit', { token })));
