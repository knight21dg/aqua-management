'use client';

import {
  attentionList,
  costBreakdown,
  feedSeries,
  growthSeries,
  limitsOf,
  measureGroups,
  ParameterKey,
  PARAMETERS,
  pondRows,
  waterSeries,
} from '@aquaflow/farm';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { Bars, Lines, Series } from '../../../../components/charts';
import { AddEntry, SetPrice } from '../../../../components/actions';
import { LabReports } from '../../../../components/medicine';
import { AddDose, RecostCrop, SetSurvival } from '../../../../components/manage-actions';
import { CloseCrop, RecordHarvest, RecordStocking, ReopenCrop } from '../../../../components/crop-actions';
import { useFarmData } from '../../../../components/data';
import {
  AttentionList,
  Figure,
  metricHelp,
  PondStatus,
  useMeasureName,
  useNames,
  useOrigin,
} from '../../../../components/domain';
import { Entries } from '../../../../components/entries';
import { Card, PageHead, Section, Select, Stat, Stats } from '../../../../components/ui';
import { useView } from '../../../../components/view';
import { number, rupees } from '../../../../lib/format';
import { recordsHref, Register } from '../../../../lib/records';

const FROM_ENTRIES: Record<string, Register> = {
  abw: 'growth',
  adg: 'growth',
  biomass: 'growth',
  survival: 'deaths',
  feed: 'feed',
  fcr: 'feed',
  harvested: 'harvest',
  revenue: 'harvest',
};

export default function CropPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useView();
  // Any crop can be opened, whichever farm is chosen elsewhere.
  const { data, stock, today, allViews: views, can } = useFarmData();
  const money = can('money.view');
  const names = useNames();
  const measureName = useMeasureName();
  const [from, fromName] = useOrigin();
  const [parameter, setParameter] = useState<ParameterKey>('doMgL');

  const view = views.find((v) => v.crop.id === id);
  if (!view) {
    return (
      <div className="center">
        <p>{t('notFound')}</p>
        <Link href="/">{t('navOverview')}</Link>
      </div>
    );
  }
  const { crop, pond, summary } = view;

  const state = pondRows(data, views, today).find((r) => r.pond.id === pond.id)?.state;
  // The cost matters have their own notes below.
  const attention = attentionList(data, views, today).filter(
    (i) => i.cropId === crop.id && i.kind !== 'stockCost' && i.kind !== 'unbought',
  );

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
  const label = (key: string) => measureName(key, !summary.closed);

  /** The entries a figure is worked out from. */
  const behind = (key: string) =>
    key in FROM_ENTRIES ? recordsHref(FROM_ENTRIES[key]!, { pond: pond.id }) : key === 'days' ? '#entries' : '#costs';

  const farm = names.farmOf(pond);
  const back = (
    <p className="back no-print">
      <Link href={from}>← {t('backTo', { page: t(fromName) })}</Link>
    </p>
  );
  const facts = [
    farm && `${t('farmPage')}: ${farm}`,
    `${t('stocked')}: ${crop.stockingDate ?? '–'}`,
    `${t('stage')}: ${summary.closed ? t('closed') : crop.status === 'preparation' ? t('st_preparing') : t('running')}`,
  ];

  return (
    <>
      {back}
      <PageHead title={pond.name} note={facts.filter(Boolean).join(' · ')}>
        {!summary.closed && state && <PondStatus state={state} />}
        {crop.status !== 'preparation' && (
          <Link className="no-print" href={`/crops/${crop.id}/report`}>
            {t('cropReport')}
          </Link>
        )}
      </PageHead>

      {attention.length > 0 && (
        <Section title={t('cropAttention')}>
          <div className="card">
            <AttentionList items={attention} here />
          </div>
        </Section>
      )}
      {money && summary.costIncomplete && <p className="warning-note">{t('incompleteNote')}</p>}
      {money && summary.stockCostNowPaise !== null && (
        <p className="warning-note">{t('stockCostNow', { amount: rupees(summary.stockCostNowPaise) })}</p>
      )}
      {money && !summary.closed && <p className="note">{t('runningNote')}</p>}

      {measureGroups(view).filter((g) => money || g.group !== 'money').map((g) => (
        <Section key={g.group} title={t(`grp_${g.group}`)}>
          {g.shown.length > 0 && (
            <Stats columns={g.group === 'money' ? 3 : undefined}>
              {g.shown.map(({ metric, value }) => (
                <Stat
                  key={metric.key}
                  label={`${label(metric.key)}${!summary.closed && metric.estimatedWhileRunning ? ` (${t('estimate')})` : ''}`}
                  value={<Figure metric={metric} value={value} view={view} unit />}
                  help={t(
                    metric.key === 'survival' && !summary.closed
                      ? summary.survivalByOwner
                        ? 'survivalOwner'
                        : 'survivalDeaths'
                      : metricHelp(metric.key),
                  )}
                  href={behind(metric.key)}
                />
              ))}
            </Stats>
          )}
          {g.waiting.length > 0 && (
            <p className="note">{t('waiting', { list: g.waiting.map((x) => label(x.metric.key)).join(', ') })}</p>
          )}
        </Section>
      ))}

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

      {money && (
        <Card id="costs" title={t('costByCategory')}>
          <Bars
            format={rupees}
            bars={costBreakdown(data, stock, [crop.id]).map((row) => ({
              id: row.category,
              label: t(`c_${row.category}`),
              value: row.paise,
            }))}
          />
        </Card>
      )}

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
          {money && <Link href="/crops">{t('navCrops')}</Link>}
        </Card>
      )}

      {!summary.closed && (
        <div className="buttons no-print">
          {crop.status === 'preparation' ? (
            <RecordStocking crop={crop} pondName={pond.name} />
          ) : (
            <>
              <AddEntry type="feed" cropId={crop.id} />
              <AddEntry type="water" cropId={crop.id} />
              <AddEntry type="check_tray" cropId={crop.id} />
              <AddEntry type="mortality" cropId={crop.id} />
              <AddEntry type="sampling" cropId={crop.id} />
              <AddDose crop={crop} pondName={pond.name} />
              <SetSurvival crop={crop} pondName={pond.name} />
              <SetPrice crop={crop} about={pond.name} />
              <RecordHarvest crop={crop} pondName={pond.name} />
            </>
          )}
          <CloseCrop crop={crop} pondName={pond.name} />
        </div>
      )}
      {summary.closed && (
        <div className="buttons no-print">
          <ReopenCrop crop={crop} pondName={pond.name} />
          <RecostCrop crop={crop} />
        </div>
      )}

      <LabReports crop={crop} pondName={pond.name} />

      <Card id="entries" title={t('entries')}>
        <Entries key={crop.id} cropId={crop.id} file={`entries-${pond.name}-${crop.stockingDate ?? crop.startDate}`} />
      </Card>
    </>
  );
}
