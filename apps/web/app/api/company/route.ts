import type { NextRequest } from 'next/server';
import { api, route, withSession } from '../../../lib/server/api';

export const dynamic = 'force-dynamic';

export const GET = (request: NextRequest) => route(request, () => withSession((token) => api('/company', { token })));
