'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Sent, useFarmData } from '../../../components/data';
import { Contact, roleName } from '../../../components/domain';
import { ActionButton } from '../../../components/forms';
import { Card, Column, DataTable, PageHead } from '../../../components/ui';
import { useView } from '../../../components/view';
import type { Permission } from '../../../lib/access';

interface Scope {
  kind: 'company' | 'farm' | 'pond';
  targetId?: string | null;
}
interface Member {
  id: string;
  mobile: string;
  name: string | null;
  role: string;
  you: boolean;
  scopes: Scope[];
}
interface Invite {
  id: string;
  mobile: string;
  role: string;
  scopes: Scope[];
  expiresAt: string;
}
interface Team {
  members: Member[];
  invites: Invite[];
  roles: { key: string; name: string; permissions: Permission[] }[];
}

/** The API's error codes, as reasons the form can say. */
const REASONS: Record<string, string> = {
  CONFLICT: 'lastOwner',
  FORBIDDEN: 'forbidden',
  VALIDATION_FAILED: 'invalid',
  NOT_FOUND: 'unknown_record',
};

export default function TeamPage() {
  const { t } = useView();
  const { data, demo, role: myRole, can } = useFarmData();
  const router = useRouter();
  const [team, setTeam] = useState<Team | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    if (demo) return setTeam({ members: [], invites: [], roles: [] });
    try {
      const response = await fetch('/api/team', { cache: 'no-store' });
      if (response.status === 401) return router.replace('/login');
      if (!response.ok) throw new Error(String(response.status));
      setTeam((await response.json()) as Team);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [demo, router]);

  useEffect(() => {
    void load();
  }, [load]);

  const change = (body: Record<string, string>) => async (): Promise<Sent> => {
    if (demo) return { ok: false, reason: 'demo' };
    try {
      const response = await fetch('/api/team', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const code = ((await response.json().catch(() => null)) as { code?: string } | null)?.code ?? '';
        return { ok: false, reason: REASONS[code] ?? 'unreachable' };
      }
      await load();
      return { ok: true };
    } catch {
      return { ok: false, reason: 'unreachable' };
    }
  };

  const places = (scopes: Scope[]) =>
    scopes.map((s) => (s.kind === 'company' ? t('wholeCompany') : data.nameOf(s.kind, s.targetId))).join(', ');
  const placeChoices: [string, string][] = [
    ...data.farms.map((f): [string, string] => [`farm:${f.id}`, f.name]),
    ...data.ponds.map((p): [string, string] => [`pond:${p.id}`, `${p.name} · ${data.nameOf('farm', p.farmId)}`]),
    ['company:', t('wholeCompany')],
  ];
  // Nobody gives more than they have; only an owner makes an owner.
  const roleChoices = (team?.roles ?? [])
    .filter((r) => (r.key === 'owner' ? myRole === 'owner' : r.permissions.every(can)))
    // Fewest permissions first and the owner last, so that the most is never given by not choosing.
    .sort((a, b) => Number(a.key === 'owner') - Number(b.key === 'owner') || a.permissions.length - b.permissions.length)
    .map((r): [string, string] => [r.key, roleName(t, r.key)]);

  const person = (m: Member) => m.name ?? m.mobile;
  const members: Column<Member>[] = [
    {
      key: 'person',
      label: t('person'),
      render: (m) => (
        <span className="name">
          <span>
            {person(m)}
            {m.you && ` (${t('you')})`}
          </span>
          {m.name && <small>{m.mobile}</small>}
          {!m.you && <Contact mobile={m.mobile} person={person(m)} />}
        </span>
      ),
      csv: person,
    },
    { key: 'role', label: t('role'), render: (m) => roleName(t, m.role), csv: (m) => roleName(t, m.role) },
    { key: 'place', label: t('worksAt'), render: (m) => places(m.scopes), csv: (m) => places(m.scopes) },
    {
      key: 'act',
      label: t('action'),
      render: (m) =>
        m.you ? null : (
          <span className="buttons">
          <ActionButton
            label={t('changeMember')}
            title={`${t('changeMember')} · ${person(m)}`}
            note={t('changeMemberNote', { person: person(m) })}
            fields={[
              { name: 'role', label: t('role'), kind: 'select', options: roleChoices, value: m.role },
              {
                name: 'place',
                label: t('worksAt'),
                kind: 'select',
                options: placeChoices,
                value: `${m.scopes[0]?.kind}:${m.scopes[0]?.targetId ?? ''}`,
              },
            ]}
            build={({ role, place }) => {
              const [kind, targetId] = (place as string).split(':') as [string, string];
              if (role === 'owner' && kind !== 'company') return { field: 'place', error: t('ownerEverything') };
              return change({ action: 'change', id: m.id, role: role as string, kind, targetId });
            }}
          />
          <ActionButton
            label={t('remove')}
            title={t('removeMember')}
            note={t('removeMemberNote', { person: person(m) })}
            submit={t('removeMember')}
            build={() => change({ action: 'remove', id: m.id })}
          />
          </span>
        ),
    },
  ];
  const invites: Column<Invite>[] = [
    { key: 'mobile', label: t('mobile'), render: (i) => i.mobile, csv: (i) => i.mobile },
    { key: 'role', label: t('role'), render: (i) => roleName(t, i.role), csv: (i) => roleName(t, i.role) },
    { key: 'place', label: t('worksAt'), render: (i) => places(i.scopes), csv: (i) => places(i.scopes) },
    { key: 'until', label: t('openUntil'), render: (i) => i.expiresAt.slice(0, 10), csv: (i) => i.expiresAt.slice(0, 10) },
    {
      key: 'act',
      label: t('action'),
      render: (i) => (
        <ActionButton label={t('cancelInvite')} note={i.mobile} submit={t('cancelInvite')} build={() => change({ action: 'cancel', id: i.id })} />
      ),
    },
  ];

  return (
    <>
      <PageHead title={t('navTeam')} note={demo ? t('teamDemo') : undefined}>
        {team && (
          <ActionButton
            label={t('invite')}
            note={t('inviteNote')}
            primary
            submit={t('invite')}
            blocked={demo ? t('why_demo') : undefined}
            fields={[
              { name: 'mobile', label: t('mobile'), kind: 'text', tel: true, max: 14 },
              { name: 'role', label: t('role'), kind: 'select', options: roleChoices },
              { name: 'place', label: t('worksAt'), kind: 'select', options: placeChoices },
            ]}
            build={({ mobile, role, place }) => {
              const [kind, targetId] = (place as string).split(':') as [string, string];
              if (role === 'owner' && kind !== 'company') return { field: 'place', error: t('ownerEverything') };
              return change({ action: 'invite', mobile: mobile as string, role: role as string, kind, targetId });
            }}
          />
        )}
      </PageHead>
      {failed && (
        <p className="warning-note" role="alert">
          {t('errReach')}{' '}
          <button type="button" className="link" onClick={() => void load()}>
            {t('retry')}
          </button>
        </p>
      )}
      {!team && !failed && <p role="status">{t('loading')}</p>}
      {team && (
        <>
          <Card title={t('members')}>
            <DataTable columns={members} rows={team.members} rowKey={(m) => m.id} file="members" />
          </Card>
          <Card title={t('openInvites')}>
            <DataTable columns={invites} rows={team.invites} rowKey={(i) => i.id} file="invitations" empty={t('noInvites')} />
          </Card>
        </>
      )}
    </>
  );
}
