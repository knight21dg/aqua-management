'use client';

import {
  costBreakdown,
  Fact,
  feedSeries,
  growthSeries,
  limitsOf,
  METRICS,
  ParameterKey,
  PARAMETERS,
  waterAlerts,
  waterSeries,
} from '@aquaflow/farm';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { Bars, Lines, Series } from '../../../../components/charts';
import { useFarmData } from '../../../../components/data';
import { Figure, metricName, PondStatus, useNames } from '../../../../components/domain';
import { Card, Column, DataTable, PageHead, Select } from '../../../../components/ui';
import { useView } from '../../../../components/view';
import { number, rupees } from '../../../../lib/format';
import type { Key } from '../../../../lib/i18n';

export default function CropPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useView();
  // Any crop can be opened, whichever farm is chosen elsewhere.
  const { data, stock, today, allViews: views } = useFarmData();
  const names = useNames();
  const [parameter, setParameter] = useState<ParameterKey>('doMgL');

  const view = views.find((v) => v.crop.id === id);
  if (!view) return <p className="center">{t('notFound')}</p>;
  const { crop, pond, summary } = view;

  const limits = limitsOf(data, pond.farmId);
  const rule = PARAMETERS.find((p) => p.key === parameter)!;
  const lines = [rule.critical, rule.min, rule.max].flatMap((name) => {
    const value = name ? limits[name] : undefined;
    return value === undefined ? [] : [{ value, label: `${t('limit')} ${number(value)}` }];
  });
  const water = waterSeries(data, view, parameter);
  const twice = water.some((d) => d.low !== d.high);
  const waterLines: Series[] = [
    {
      name: twice ? t('lowest') : t(`p_${parameter}`),
      slot: 1,
      points: water.map((d) => ({ x: d.x, y: d.low })),
    },
    ...(twice ? [{ name: t('highest'), slot: 2 as const, points: water.map((d) => ({ x: d.x, y: d.high })) }] : []),
  ];

  const others = views.filter((v) => v.pond.id === pond.id && v.crop.id !== crop.id);

  const describe = (r: Fact): string => {
    const d = r.data as Record<string, number | string | boolean>;
    const item = () => `${data.nameOf('product', d.productId as string)} ${number((d.quantity as number) / 1000)}`;
    switch (r.type) {
      case 'feed':
        return `${d.mealNo}: ${number((d.quantityG as number) / 1000)} kg`;
      case 'check_tray':
        return `${d.mealNo}: ${d.result}`;
      case 'water':
        return PARAMETERS.flatMap((p) => (d[p.key] === undefined ? [] : [`${t(`p_${p.key}`)} ${d[p.key]}`])).join(' · ');
      case 'mortality':
        return number(d.count as number);
      case 'sampling':
        return `${d.count} = ${number(d.totalWeightG as number)} g`;
      case 'harvest':
        return `${number((d.weightG as number) / 1000)} kg · ${d.countPerKg}/kg`;
      case 'survival':
        return `${number((d.survivalBp as number) / 100)}%`;
      default:
        return item();
    }
  };
  const typeName = (r: Fact) => t(`e_${r.type}` as Key);
  const columns: Column<Fact>[] = [
    { key: 'date', label: t('date'), render: (r) => r.localDate, csv: (r) => r.localDate },
    { key: 'type', label: t('type'), render: typeName, csv: typeName },
    { key: 'details', label: t('details'), render: describe, csv: describe },
  ];

  return (
    <>
      <PageHead
        title={names.pond(pond)}
        note={`${t('stocked')}: ${crop.stockingDate ?? '–'} · ${summary.closed ? t('closed') : t('running')}`}
      >
        {!summary.closed && <PondStatus pondId={pond.id} alerts={waterAlerts(data, today)} />}
      </PageHead>

      <div className="stats">
        {METRICS.filter((m) => m.value(view) !== null).map((m) => (
          <div className="stat" key={m.key}>
            <span className="stat-label">{t(metricName(m.key))}</span>
            <strong>
              <Figure metric={m} value={m.value(view)} view={view} />
            </strong>
          </div>
        ))}
      </div>
      {summary.costIncomplete && <p className="warning-note">{t('incompleteNote')}</p>}

      <div className="two">
        <Card title={t('growth')}>
          <Lines
            label={t('growth')}
            xLabel={t('day')}
            series={[{ name: t('m_abw'), slot: 1, points: growthSeries(data, view) }]}
          />
        </Card>
        <Card title={`${t('feedByDay')} (kg)`}>
          <Lines
            label={t('feedByDay')}
            xLabel={t('day')}
            series={[{ name: t('m_feed'), slot: 1, points: feedSeries(data, view) }]}
          />
        </Card>
      </div>

      <Card title={t('water')}>
        <Select
          label={t('measure')}
          value={parameter}
          onChange={(v) => setParameter(v as ParameterKey)}
          options={PARAMETERS.map((p): [string, string] => [p.key, t(`p_${p.key}`)])}
        />
        <Lines label={t(`p_${parameter}`)} xLabel={t('day')} series={waterLines} limits={lines} fromZero={false} />
      </Card>

      <Card title={t('costByCategory')}>
        <Bars
          format={rupees}
          bars={costBreakdown(data, stock, [crop.id]).map((row) => ({
            id: row.category,
            label: t(`c_${row.category}`),
            value: row.paise,
          }))}
        />
      </Card>

      {others.length > 0 && (
        <Card title={t('otherCrops')}>
          <ul className="plain">
            {others.map((v) => (
              <li key={v.crop.id}>
                <Link href={`/crops/${v.crop.id}`}>{names.crop(v)}</Link> ·{' '}
                {v.summary.closed ? t('closed') : t('running')}
              </li>
            ))}
          </ul>
          <Link href="/crops">{t('navCrops')}</Link>
        </Card>
      )}

      <Card title={t('entries')}>
        <div className="short">
          <DataTable
            columns={columns}
            rows={[...data.records(crop.id)].reverse()}
            rowKey={(r) => r.id}
            file={`entries-${pond.name}-${crop.stockingDate ?? crop.startDate}`}
          />
        </div>
      </Card>
    </>
  );
}
