'use client';

/** The home page of those who do the work and are not shown money. */
import { metricByKey, POND_STATES, PondRow, pondRows } from '@aquaflow/farm';
import { bare, forCsv } from '../lib/format';
import { useFarmData } from './data';
import { AttentionList, PondName, PondStatus, stateName, useMeasureName, useNames, useUnits } from './domain';
import { ActionCenter, FarmGlance, LinkCards, PhotoLinks } from './home-look';
import { People, Welcome } from './people';
import { Column, DataTable, Section } from './ui';
import { useView } from './view';
import { NeedsYou } from './work';

const SHOWN = ['days', 'abw', 'survival'] as const;

export function WorkHome() {
  const { t } = useView();
  const { data, allViews, farmId, today, attention } = useFarmData();
  const names = useNames();
  const measureName = useMeasureName();
  const { metricHead } = useUnits();
  const ponds = pondRows(data, allViews, today, farmId);

  const columns: Column<PondRow>[] = [
    {
      key: 'pond',
      label: t('pond'),
      render: (r) => <PondName pond={r.pond} href={r.latest ? `/crops/${r.latest.crop.id}` : undefined} />,
      csv: (r) => names.pond(r.pond),
    },
    {
      key: 'status',
      label: t('status'),
      render: (r) => <PondStatus state={r.state} />,
      csv: (r) => t(stateName(r.state)),
      sort: (r) => POND_STATES.indexOf(r.state),
    },
    ...SHOWN.map((key): Column<PondRow> => {
      const m = metricByKey(key);
      const value = (r: PondRow) => (r.current ? m.value(r.current) : null);
      return {
        key,
        label: metricHead(m, measureName(key, true)),
        align: 'right',
        render: (r) => {
          const v = value(r);
          return v === null ? <span className="missing">–</span> : bare(m.unit, v);
        },
        csv: (r) => forCsv(m.unit, value(r)),
      };
    }),
  ];

  return (
    <>
      <Welcome />
      <PhotoLinks />
      <LinkCards />
      <NeedsYou />
      <People />
      <ActionCenter />
      <FarmGlance />
      {attention.length > 0 && (
        <Section title={t('attentionPonds')}>
          <div className="card">
            <AttentionList items={attention} />
          </div>
        </Section>
      )}
      <Section title={t('yourPonds')}>
        <div className="card">
          <DataTable columns={columns} rows={ponds} rowKey={(r) => r.pond.id} file={`ponds-${today}`} empty={t('noPondsYou')} />
        </div>
      </Section>
    </>
  );
}
