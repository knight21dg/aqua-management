'use client';

import Link from 'next/link';
import { useState } from 'react';
import { chooseDemo, useFarmData } from '../../../components/data';
import { roleName } from '../../../components/domain';
import { useMe } from '../../../components/settings';
import { PageHead, Section } from '../../../components/ui';
import { useView } from '../../../components/view';
import { findSettings, Place, settingGroups } from '../../../lib/settings';

const Icon = ({ path }: { path: string }) => (
  <span className="round-icon">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={path} />
    </svg>
  </span>
);

/** Who is signed in, a search, and every place where something is set. Only those this person may open are listed. */
export default function SettingsPage() {
  const { t } = useView();
  const { company, demo, role, can, packs, name } = useFarmData();
  const { me } = useMe();
  const [typed, setTyped] = useState('');
  const groups = settingGroups(can, packs);
  const words = typed.trim();
  const found = findSettings(groups, words);
  const shown = me?.name ?? name ?? (demo ? t('demoBadge') : roleName(t, role));

  const card = (place: Place) => (
    <Link key={place.href} href={place.href} className="set-card">
      <Icon path={place.icon} />
      <span>
        <strong>{t(place.title)}</strong>
        <small>{t(place.note)}</small>
      </span>
    </Link>
  );

  const leave = async () => {
    if (!demo) await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    chooseDemo(false);
    // A full load drops everything held in memory.
    window.location.assign('/login');
  };

  return (
    <>
      <PageHead title={t('navSettings')} />
      <Link href="/settings/profile" className="set-me">
        <span className="initial" aria-hidden="true">
          {[...shown][0]!.toUpperCase()}
        </span>
        <span>
          <strong>{shown}</strong>
          <small>{[roleName(t, role), !demo && company, me?.mobile].filter(Boolean).join(' · ')}</small>
        </span>
        <span aria-hidden="true">›</span>
      </Link>

      <label className="field set-search">
        <span>{t('setSearch')}</span>
        <input type="search" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={t('setSearchHint')} />
      </label>

      {words ? (
        <>
          <p className="note" role="status">
            {found.length ? t('setFound', { n: found.length }) : t('setNone', { words })}
          </p>
          {found.length > 0 && (
            <ul className="set-rows card">
              {found.map(({ place, setting }) => (
                <li key={`${place.href} ${setting ?? ''}`}>
                  <Link href={place.href}>{t(setting ?? place.title)}</Link>
                  <small>{t(setting ? place.title : place.note)}</small>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        groups.map(([group, places]) => (
          <Section key={group} title={t(group)}>
            <div className="set-cards">{places.map(card)}</div>
          </Section>
        ))
      )}

      <div className="buttons no-print">
        <button type="button" onClick={() => void leave()}>
          {demo ? t('leaveDemo') : t('signOut')}
        </button>
      </div>
    </>
  );
}
