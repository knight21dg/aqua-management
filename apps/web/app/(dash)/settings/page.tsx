'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Sent, useFarmData } from '../../../components/data';
import { roleName } from '../../../components/domain';
import { ActionButton } from '../../../components/forms';
import { Card, PageHead } from '../../../components/ui';
import { LanguageSwitch, useView, ViewControls } from '../../../components/view';
import { menuPages } from '../../../lib/access';
import { change } from '../../../lib/company';

/** The other pages where something is set up. Only those this person may open are listed. */
const ELSEWHERE = {
  '/company': 'setCompanyNote',
  '/team': 'setTeamNote',
  '/alerts': 'setAlertsNote',
  '/setup': 'setPondsNote',
  '/stock': 'setStockNote',
  '/history': 'setHistoryNote',
} as const;

export default function SettingsPage() {
  const { t } = useView();
  const { company, demo, role, can, packs, reload } = useFarmData();
  const [me, setMe] = useState<{ mobile: string; name: string | null } | null>(null);

  const load = useCallback(async () => {
    if (demo) return;
    // Without an answer the card shows the rest; the page's buttons still work.
    const response = await fetch('/api/me', { cache: 'no-store' }).catch(() => null);
    if (response?.ok) setMe(((await response.json()) as { user: { mobile: string; name: string | null } }).user);
  }, [demo]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = (path: string, body: object) => async (): Promise<Sent> => {
    const sent = await change(path, body);
    if (sent.ok) {
      await load();
      // The company's name and the names beside entries are part of the figures.
      reload();
    }
    return sent;
  };

  const everywhere = async (): Promise<Sent> => {
    const sent = await change('/api/auth/logout-all', {});
    // A full load drops everything held in memory.
    if (sent.ok) window.location.assign('/login');
    return sent;
  };

  const blocked = demo ? t('why_demo') : undefined;
  const pages = menuPages(can, packs).filter((p) => p.href in ELSEWHERE);

  return (
    <>
      <PageHead title={t('navSettings')} />

      <Card title={t('yourAccount')}>
        <ul className="plain">
          <li>
            {t('yourName')}: <strong>{me?.name ?? '–'}</strong>
          </li>
          <li>
            {t('mobile')}: <strong>{me?.mobile ?? '–'}</strong>
          </li>
          <li>{t('yourRole', { role: roleName(t, role) })}</li>
        </ul>
        <p className="note">{t('noPassword')}</p>
        <div className="buttons">
          <ActionButton
            label={t('changeName')}
            title={t('yourName')}
            note={t('yourNameNote')}
            blocked={blocked}
            fields={[{ name: 'name', label: t('yourName'), kind: 'text', max: 80, value: me?.name ?? '' }]}
            build={({ name }) => save('/api/me', { name: name as string })}
          />
          <ActionButton
            label={t('signOutAll')}
            note={t('signOutAllNote')}
            submit={t('signOutAll')}
            blocked={blocked}
            build={() => everywhere}
          />
        </div>
      </Card>

      <Card title={t('display')} note={t('displayNote')}>
        <LanguageSwitch />
        <ViewControls />
      </Card>

      <Card title={t('yourCompany')}>
        <p>
          <strong>{demo ? t('demoBadge') : company}</strong>
        </p>
        {can('company.manage') && (
          <div className="buttons">
            <ActionButton
              label={t('renameCompany')}
              blocked={blocked}
              fields={[{ name: 'name', label: t('companyName'), kind: 'text', max: 100, value: company }]}
              build={({ name }) => save('/api/company/name', { name: name as string })}
            />
          </div>
        )}
      </Card>

      <Card title={t('moreSettings')}>
        <ul className="plain">
          {pages.map((p) => (
            <li key={p.href}>
              <Link href={p.href}>{t(p.label)}</Link> <small>{t(ELSEWHERE[p.href as keyof typeof ELSEWHERE])}</small>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
