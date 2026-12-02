'use client';

import { CropView, Metric, MetricKey, METRICS, metricByKey, rankGroup, RankedRow } from '@aquaflow/farm';
import Link from 'next/link';
import { useState } from 'react';
import { Bars } from '../../../components/charts';
import { useFarmData } from '../../../components/data';
import { FarmFilter, Figure, metricName, useNames } from '../../../components/domain';
import { Card, Column, DataTable, PageHead, Select } from '../../../components/ui';
import { useView } from '../../../components/view';
import { byUnit, forCsv, rupeesShort } from '../../../lib/format';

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
  const [key, setKey] = useState<MetricKey>('fcr');
  const metric = metricByKey(key);
  const { median, rows } = rankGroup(
    views.filter((v) => !v.summary.closed),
    key,
  );

  const tag = (r: RankedRow) =>
    r.unreliable ? t('incomplete') : r.standing === 'best' ? t('best') : r.standing === 'worst' ? t('worst') : undefined;
  const difference = (value: number) => `${value > 0 ? '+' : ''}${byUnit(metric.unit, value)}`;

  const columns: Column<RankedRow>[] = [
    {
      key: 'pond',
      label: t('pond'),
      render: (r) => <Link href={`/crops/${r.view.crop.id}`}>{names.pond(r.view.pond)}</Link>,
      csv: (r) => names.pond(r.view.pond),
    },
    {
      key: 'vs',
      label: t('vsMedian'),
      align: 'right',
      render: (r) => (r.fromMedian === null ? '–' : difference(r.fromMedian)),
      csv: (r) => forCsv(metric.unit, r.fromMedian),
    },
    ...KEYS.map((k): Column<RankedRow> => {
      const m: Metric = METRICS.find((x) => x.key === k)!;
      const value = (v: CropView) => m.value(v);
      return {
        key: k,
        label: t(metricName(k)),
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
      <PageHead title={t('navPonds')} note={`≈ ${t('estimateNote')}`}>
        <FarmFilter />
        <Select
          label={t('measure')}
          value={key}
          onChange={(v) => setKey(v as MetricKey)}
          options={KEYS.map((k): [string, string] => [k, t(metricName(k))])}
        />
      </PageHead>

      <Card title={t(metricName(key))} note={`${better} ${t('ageNote')}`}>
        <Bars
          format={(v) => (metric.unit === 'paise' ? rupeesShort(v) : byUnit(metric.unit, v))}
          reference={median === null ? null : { value: median, label: t('median') }}
          bars={rows.map((r) => ({
            id: r.view.crop.id,
            label: names.pond(r.view.pond),
            sub: r.view.days === null ? undefined : `${t('m_days')}: ${r.view.days}`,
            value: r.value,
            tag: tag(r),
            href: `/crops/${r.view.crop.id}`,
          }))}
        />
        {rows.some((r) => r.unreliable) && <p className="warning-note">{t('incompleteNote')}</p>}
      </Card>

      <Card>
        <DataTable columns={columns} rows={rows} rowKey={(r) => r.view.crop.id} file={`compare-${key}-${today}`} />
      </Card>
    </>
  );
}
