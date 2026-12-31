'use client';

import { byOpenThenNewest } from '@aquaflow/farm';
import { useState } from 'react';
import { useFarmData } from '../../../components/data';
import { FarmFilter, useNames } from '../../../components/domain';
import { PageHead, Section, Select } from '../../../components/ui';
import { PlanVisits, VisitCard } from '../../../components/visits';
import { useView } from '../../../components/view';

/** Who goes to which pond on which days, and what they found. A worker gets only the visits given to them. */
export default function VisitsPage() {
  const { t } = useView();
  const { data, farmId, can } = useFarmData();
  const names = useNames();
  const [chosen, setPondId] = useState('');
  const ponds = data.ponds.filter((p) => (!farmId || p.farmId === farmId));
  const visited = ponds.filter((p) => data.visits.some((v) => v.pondId === p.id));
  const pondId = visited.some((p) => p.id === chosen) ? chosen : '';
  const plans = data.visits.filter((v) => (pondId ? v.pondId === pondId : ponds.some((p) => p.id === v.pondId))).sort(byOpenThenNewest);
  const open = plans.filter((p) => p.status === 'open');
  const past = plans.filter((p) => p.status !== 'open');
  return (
    <>
      <PageHead title={t('navVisits')} note={t(can('visit.manage') ? 'visitsNote' : 'visitsNoteOwn')}>
        <FarmFilter />
        {visited.length > 1 && (
          <Select
            label={t('pond')}
            value={pondId}
            onChange={setPondId}
            options={[['', t('allPonds')], ...visited.map((p): [string, string] => [p.id, names.pond(p)])]}
          />
        )}
      </PageHead>
      <div className="buttons">
        <PlanVisits primary />
      </div>
      <Section title={t('visitsOpen')}>
        {open.length ? open.map((p) => <VisitCard key={p.id} plan={p} />) : <p className="empty">{t('noVisits')}</p>}
      </Section>
      {past.length > 0 && (
        <Section title={t('visitsPast')}>
          {past.map((p) => (
            <VisitCard key={p.id} plan={p} />
          ))}
        </Section>
      )}
    </>
  );
}
