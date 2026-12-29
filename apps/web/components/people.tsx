'use client';

/** The people at work, by name, and the greeting of whoever is signed in. */
import { peopleAtWork } from '@aquaflow/farm';
import Link from 'next/link';
import { recordsByHref } from '../lib/records';
import { useFarmData } from './data';
import { roleName } from './domain';
import { useAuthor } from './entries';
import { Section } from './ui';
import { useView } from './view';
import { Water } from './water';

export function Welcome() {
  const { t } = useView();
  const { name, company, role, demo, loadedAt } = useFarmData();
  const hour = loadedAt.getHours();
  const greeting = t(hour < 12 ? 'goodMorning' : hour < 17 ? 'goodAfternoon' : 'goodEvening');
  return (
    <header className="welcome">
      <Water shrimp />
      <div>
        <p>{greeting}</p>
        <h1>{demo ? t('demoBadge') : (name ?? roleName(t, role))}</h1>
        {!demo && <p>{name ? `${roleName(t, role)} · ${company}` : company}</p>}
        {!demo && !name && <Link href="/settings">{t('addYourName')}</Link>}
      </div>
    </header>
  );
}

export function People() {
  const { t } = useView();
  const { data, today, farmId, userId, name } = useFarmData();
  const author = useAuthor();
  const people = peopleAtWork(data, today, farmId);
  if (!people.length) return null;
  return (
    <Section title={t('peopleAtWork')} note={t('peopleAtWorkNote')}>
      <div className="people">
        {people.map((p) => {
          const shown = (p.id === userId && name) || author(p.newest) || '–';
          const role = p.newest.author?.role;
          return (
            <Link key={p.id} href={recordsByHref(p.id)} className="person">
              <span className="initial" aria-hidden="true">
                {[...shown][0]!.toUpperCase()}
              </span>
              <span>
                <strong>
                  {shown}
                  {p.id === userId && ` (${t('you')})`}
                </strong>
                <small>{[role && roleName(t, role), p.today ? t('entriesToday', { n: p.today }) : t('lastEntry', { date: p.newest.localDate })].filter(Boolean).join(' · ')}</small>
              </span>
            </Link>
          );
        })}
      </div>
    </Section>
  );
}
