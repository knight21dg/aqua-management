'use client';

import { CropView, Metric, MetricKey, metricByKey, rankAnswer, rankGroup, RankedRow } from '@aquaflow/farm';
import { useState } from 'react';
import { Bars } from '../../../components/charts';
import { useFarmData } from '../../../components/data';
import { Figure, Meanings, metricHelp, PondName, useMeasureName, useNames, useUnits } from '../../../components/domain';
import { Card, Column, DataTable, PageHead, Select } from '../../../components/ui';
import { useView } from '../../../components/view';
import { bare, byUnit, forCsv } from '../../../lib/format';

/** Measures that mean something while a crop is running. */
const KEYS: MetricKey[] = [
  'fcr',
  'costPerKg',
  'abw',
  'adg',
  'survival',
  'profitPerAcre',
  'profit',
  'biomass',
  'cost',
  'feed',
  'days',
];

export default function ComparePonds() {
  const { t } = useView();
  const { views, today } = useFarmData();
  const names = useNames();
  const measureName = useMeasureName();
  const { metricHead, head, show } = useUnits();
  const [key, setKey] = useState<MetricKey>('fcr');
  const metric = metricByKey(key);
  const ranked = rankGroup(
    views.filter((v) => !v.summary.closed),
    key,
  );
  const { median, rows } = ranked;
  const answer = rankAnswer(key, ranked);

  const tag = (r: RankedRow) =>
    r.unreliable ? t('incomplete') : r.standing === 'best' ? t('best') : r.standing === 'worst' ? t('worst') : undefined;
  const difference = (value: number) => `${value > 0 ? '+' : ''}${bare(metric.unit, value)}`;
  const label = (m: Metric) => metricHead(m, measureName(m.key, true));
  const list = (group: RankedRow[]) => group.map((r) => names.pond(r.view.pond)).join(', ');

  const sentences = ((): string[] => {
    const { counted, first, last } = answer;
    if (counted === 0) return [t('ansNone')];
    const value = (group: RankedRow[]) => show(metric.unit, group[0]!.value!);
    if (counted === 1) return [t('ansOne', { names: list(first), value: value(first) })];
    if (answer.level) return [t('ansLevel', { n: counted, value: value(first) })];
    return [
      t(metric.better ? 'ansBest' : 'ansHighest', { names: list(first), value: value(first) }),
      t(metric.better ? 'ansWorst' : 'ansLowest', { names: list(last), value: value(last) }),
      t('ansMedian', { n: counted, value: show(metric.unit, median!) }),
    ];
  })();

  const columns: Column<RankedRow>[] = [
    {
      key: 'pond',
      label: t('pond'),
      render: (r) => <PondName pond={r.view.pond} href={`/crops/${r.view.crop.id}`} />,
      csv: (r) => names.pond(r.view.pond),
    },
    {
      key: 'vs',
      label: head(t('vsMedian'), metric.unit),
      align: 'right',
      render: (r) => (r.fromMedian === null ? '–' : difference(r.fromMedian)),
      csv: (r) => forCsv(metric.unit, r.fromMedian),
    },
    ...KEYS.map((k): Column<RankedRow> => {
      const m = metricByKey(k);
      const value = (v: CropView) => m.value(v);
      return {
        key: k,
        label: label(m),
        align: 'right',
        render: (r) => <Figure metric={m} value={value(r.view)} view={r.view} />,
        csv: (r) => forCsv(m.unit, value(r.view)),
      };
    }),
  ];
  // The chosen measure comes first after the pond.
  const chosen = columns.findIndex((c) => c.key === key);
  columns.splice(1, 0, ...columns.splice(chosen, 1));

  const better =
    metric.better === 'higher' ? t('higherBetter') : metric.better === 'lower' ? t('lowerBetter') : t('noBetter');

  return (
    <>
      <PageHead title={t('navPonds')} note={t('runningNote')}>
        <Select
          label={t('measure')}
          value={key}
          onChange={(v) => setKey(v as MetricKey)}
          options={KEYS.map((k): [string, string] => [k, measureName(k, true)])}
        />
      </PageHead>

      {rows.length === 0 ? (
        <p className="empty">{t('noRunning')}</p>
      ) : (
        <>
          <section className="card answer" aria-live="polite">
            <h2>
              {t('answer')}: {label(metric)}
            </h2>
            {sentences.map((s) => (
              <p key={s}>{s}</p>
            ))}
            {answer.missing > 0 && <p className="note">{t('ansMissing', { n: answer.missing })}</p>}
            {answer.unreliable > 0 && <p className="warning-note">{`${t('ansShort', { n: answer.unreliable })} ${t('incompleteNote')}`}</p>}
            <p className="note">
              {t(metricHelp(key))} {metric.better ? '' : better} {t('ageNote')}
            </p>
          </section>

          <Card title={t('rankedBars')} note={metric.better ? better : undefined}>
            <Bars
              format={(v) => byUnit(metric.unit, v)}
              reference={median === null ? null : { value: median, label: t('median') }}
              bars={rows.map((r) => ({
                id: r.view.crop.id,
                label: r.view.pond.name,
                sub: [names.farmOf(r.view.pond), r.view.days === null ? undefined : `${t('m_days')} ${r.view.days}`]
                  .filter(Boolean)
                  .join(' · '),
                value: r.value,
                tag: tag(r),
                href: `/crops/${r.view.crop.id}`,
              }))}
            />
          </Card>

          <Card title={t('allFigures')}>
            <DataTable columns={columns} rows={rows} rowKey={(r) => r.view.crop.id} file={`compare-${key}-${today}`} />
            <Meanings metrics={KEYS.map((k) => [measureName(k, true), metricHelp(k)] as const)} />
          </Card>
        </>
      )}
    </>
  );
}
