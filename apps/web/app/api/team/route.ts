import type { NextRequest } from 'next/server';
import { api, ApiFailure, route, text, withSession } from '../../../lib/server/api';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f-]{36}$/i;

const get = <T>(path: string) => withSession((token) => api<T>(path, { token }));

/** Members, open invitations and the roles that can be given. The API allows only those who manage staff. */
export const GET = (request: NextRequest) =>
  route(request, async () => {
    const [team, roles] = [await get<object>('/members'), await get<object>('/roles')];
    return { ...team, ...roles };
  });

export const POST = (request: NextRequest) =>
  route(request, async () => {
    const { action, id, mobile, role, kind, targetId } = await text(
      request, 'action', 'id', 'mobile', 'role', 'kind', 'targetId',
    );
    if (action === 'invite') {
      const scope = kind === 'company' ? { kind } : { kind, targetId };
      return withSession((token) => api('/invites', { method: 'POST', body: { mobile, role, scopes: [scope] }, token }));
    }
    if (action === 'change' && UUID.test(id!)) {
      const scope = kind === 'company' ? { kind } : { kind, targetId };
      return withSession((token) => api(`/members/${id}`, { method: 'PATCH', body: { role, scopes: [scope] }, token }));
    }
    if ((action === 'remove' || action === 'cancel') && UUID.test(id!)) {
      const path = `${action === 'remove' ? '/members' : '/invites'}/${id}`;
      return withSession((token) => api(path, { method: 'DELETE', token }));
    }
    throw new ApiFailure(400, { code: 'VALIDATION_FAILED' });
  });
