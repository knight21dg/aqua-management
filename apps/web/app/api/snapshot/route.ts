import type { Change, Visitor } from '@aquaflow/farm';
import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
import { api, ApiFailure, COOKIE, route, withSession } from '../../../lib/server/api';

export const dynamic = 'force-dynamic';

/** 500 changes a page; this stops a runaway loop well above pilot size. */
const MAX_PAGES = 400;

interface Page {
  access: { role: string; permissions: string[] };
  changes: Change[];
  visitors?: Visitor[];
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
    let access: Page['access'];
    let visitors: Visitor[] = [];
    for (let page = 0; ; page++) {
      if (page === MAX_PAGES) throw new ApiFailure(413, { code: 'TOO_LARGE' });
      // Each page may need the refreshed token, so each goes through the session.
      const next = await withSession((token) => api<Page>(`/sync/pull?cursor=${cursor}`, { token }));
      // The API leaves out whatever this person may not see; the pages offer only what fits.
      access = next.access;
      if (!access.permissions.includes('farm.view')) throw new ApiFailure(403, { code: 'FORBIDDEN' });
      changes.push(...next.changes);
      visitors = next.visitors ?? [];
      cursor = next.cursor;
      if (!next.more) break;
    }
    const me = await withSession((token) =>
      api<{ user: { id: string; name: string | null }; companies: { tenantId: string; name: string }[] }>('/me', { token }),
    );
    const company = await withSession((token) =>
      api<{ packs: { pack: string; on: boolean }[] }>('/company', { token }),
    );
    return {
      packs: company.packs.filter((p) => p.on).map((p) => p.pack),
      company: me.companies.find((c) => c.tenantId === tenantId)?.name ?? '',
      role: access.role,
      permissions: access.permissions,
      userId: me.user.id,
      name: me.user.name,
      changes,
      visitors,
    };
  });
