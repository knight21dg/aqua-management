'use client';

import Link from 'next/link';
import { mayOpen } from '../lib/access';
import type { Key } from '../lib/i18n';
import { useFarmData } from './data';
import { Section } from './ui';
import { useView } from './view';

const STEPS: [string, Key][] = [
  ['/setup', 'startCropStep'],
  ['/team', 'startTeamStep'],
  ['/parties', 'startPartyStep'],
];

/** What to do first. Gone once the first crop is started. */
export function StartHere() {
  const { t } = useView();
  const { data, can, packs } = useFarmData();
  if (!data.ponds.length || data.crops.length) return null;
  return (
    <Section title={t('startHere')} note={t('startNote')}>
      <ol className="card start-here">
        {STEPS.filter(([href]) => mayOpen(href, can, packs)).map(([href, label]) => (
          <li key={href}>
            <Link href={href}>{t(label)}</Link>
          </li>
        ))}
      </ol>
    </Section>
  );
}
