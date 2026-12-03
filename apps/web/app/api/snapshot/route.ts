import type { Change } from '@aquaflow/farm';
import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
import { api, ApiFailure, COOKIE, route, withSession } from '../../../lib/server/api';

export const dynamic = 'force-dynamic';

/** 500 changes a page; this stops a runaway loop well above pilot size. */
const MAX_PAGES = 400;

interface Page {
  access: { permissions: string[] };
  changes: Change[];
  cursor: number;
  more: boolean;
}

/** Everything of the chosen company, read the same way the phone reads it. */
export const GET = (request: NextRequest) =>
  route(request, async () => {
    const tenantId = (await cookies()).get(COOKIE.tenant)?.value;
    if (!tenantId) throw new ApiFailure(401, { code: 'TENANT_REQUIRED' });
    const changes: Change[] = [];
    let cursor = 0;
    for (let page = 0; ; page++) {
      if (page === MAX_PAGES) throw new ApiFailure(413, { code: 'TOO_LARGE' });
      // Each page may need the refreshed token, so each goes through the session.
      const next = await withSession((token) => api<Page>(`/sync/pull?cursor=${cursor}`, { token }));
      // The dashboard is about money; without that permission its figures would be wrong, not just hidden.
      if (!next.access.permissions.includes('money.view')) throw new ApiFailure(403, { code: 'NO_MONEY' });
      changes.push(...next.changes);
      cursor = next.cursor;
      if (!next.more) break;
    }
    const me = await withSession((token) =>
      api<{ companies: { tenantId: string; name: string }[] }>('/me', { token }),
    );
    return { company: me.companies.find((c) => c.tenantId === tenantId)?.name ?? '', changes };
  });
