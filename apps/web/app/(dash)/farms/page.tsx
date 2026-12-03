'use client';

import { farmAnswer, FarmRollup, farmRollups } from '@aquaflow/farm';
import { useState } from 'react';
import { Bars } from '../../../components/charts';
import { useFarmData } from '../../../components/data';
import { Meanings, useMeasureName, useUnits } from '../../../components/domain';
import { Card, Choice, Column, DataTable, PageHead } from '../../../components/ui';
import { useView } from '../../../components/view';
import { bare, decimals2, rupees, rupeesExact } from '../../../lib/format';

type Stage = 'closed' | 'running';

export default function Farms() {
  const { t } = useView();
  // Every farm is shown: this page exists to compare them.
  const { allViews, today } = useFarmData();
  const { head } = useUnits();
  const [stage, setStage] = useState<Stage>('closed');
  const rows = farmRollups(allViews.filter((v) => v.summary.closed === (stage === 'closed')));
  const measureName = useMeasureName();
  const isRunning = stage === 'running';
  const profitName = measureName('profit', isRunning);
  const perAcreName = measureName('profitPerAcre', isRunning);
  const costName = measureName('cost', isRunning);

  const answer = farmAnswer(rows);
  const sentences: string[] = [];
  const { profitPerAcre: acre, costPerKg: perKg } = answer;
  if (acre) {
    const value = rupees(acre.first.profitPerAcrePaise!);
    sentences.push(
      acre.counted < 2
        ? t('farmsOne', { farm: acre.first.farm.name, name: perAcreName, value })
        : t('farmsMost', { name: perAcreName, farm: acre.first.farm.name, value, other: acre.last.farm.name, otherValue: rupees(acre.last.profitPerAcrePaise!) }),
    );
  }
  if (perKg) {
    const value = rupeesExact(perKg.first.costPerKgPaise!);
    sentences.push(
      perKg.counted < 2
        ? t('farmsOne', { farm: perKg.first.farm.name, name: t('m_costPerKg'), value })
        : t('farmsCost', { farm: perKg.first.farm.name, value, other: perKg.last.farm.name, otherValue: rupeesExact(perKg.last.costPerKgPaise!) }),
    );
  }

  const rupeeValue = (paise: number | null) => (paise === null ? null : paise / 100);
  /** A figure with, under it, what it leaves out. */
  const cell = (r: FarmRollup, text: string | null, counted: number, fromCost: boolean) => (
    <>
      {text ?? '–'}
      {text !== null && counted < r.crops && <small>{t('fromCrops', { n: counted, total: r.crops })}</small>}
      {text !== null && fromCost && r.costIncomplete && <small className="short-cost">{t('incomplete')}</small>}
    </>
  );
  const money = (paise: number | null, unit: 'paise' | 'paisePerKg' = 'paise') =>
    paise === null ? null : bare(unit, paise);

  const columns: Column<FarmRollup>[] = [
    { key: 'farm', label: t('farm'), render: (r) => <span className="name">{r.farm.name}</span>, csv: (r) => r.farm.name },
    { key: 'crops', label: t('crops'), align: 'right', render: (r) => r.crops, csv: (r) => r.crops },
    { key: 'area', label: t('area'), align: 'right', render: (r) => decimals2(r.areaAcres), csv: (r) => r.areaAcres },
    {
      key: 'fcr',
      label: t('m_fcr'),
      align: 'right',
      render: (r) => cell(r, r.fcr === null ? null : bare('ratio', r.fcr), r.cropsInRatios, false),
      csv: (r) => r.fcr,
    },
    {
      key: 'costPerKg',
      label: head(t('m_costPerKg'), 'paisePerKg'),
      align: 'right',
      render: (r) => cell(r, money(r.costPerKgPaise, 'paisePerKg'), r.cropsInCostPerKg, true),
      csv: (r) => rupeeValue(r.costPerKgPaise),
    },
    {
      key: 'cost',
      label: head(costName, 'paise'),
      align: 'right',
      render: (r) => cell(r, money(r.costPaise), r.crops, true),
      csv: (r) => r.costPaise / 100,
    },
    {
      key: 'revenue',
      label: head(t('m_revenue'), 'paise'),
      align: 'right',
      render: (r) => money(r.revenuePaise),
      csv: (r) => r.revenuePaise / 100,
    },
    {
      key: 'profit',
      label: head(profitName, 'paise'),
      align: 'right',
      render: (r) => cell(r, money(r.profitPaise), r.cropsWithProfit, true),
      csv: (r) => rupeeValue(r.profitPaise),
    },
    {
      key: 'ppa',
      label: head(perAcreName, 'paise'),
      align: 'right',
      render: (r) => cell(r, money(r.profitPerAcrePaise), r.cropsWithProfit, true),
      csv: (r) => rupeeValue(r.profitPerAcrePaise),
    },
    {
      key: 'ratios',
      label: t('cropsInRatios'),
      csvOnly: true,
      align: 'right',
      render: (r) => r.cropsInRatios,
      csv: (r) => r.cropsInRatios,
    },
  ];

  const chart = (title: string, pick: (r: FarmRollup) => number | null, format: (v: number) => string) => (
    <Card title={title}>
      <Bars
        format={format}
        bars={rows.map((r) => ({
          id: r.farm.id,
          label: r.farm.name,
          value: pick(r),
          tag: r.costIncomplete ? t('incomplete') : undefined,
        }))}
      />
    </Card>
  );

  return (
    <>
      <PageHead title={t('navFarms')}>
        <Choice<Stage>
          label={t('stage')}
          value={stage}
          onChange={setStage}
          options={[
            ['closed', t('closed')],
            ['running', t('running')],
          ]}
        />
      </PageHead>
      <p className="note">{stage === 'running' ? `${t('runningNote')} ${t('weightedNote')}` : t('finishedNote')}</p>
      <section className="card answer" aria-live="polite">
        <h2>
          {t('answer')}
          {isRunning && ` (${t('estimate')})`}
        </h2>
        {sentences.length ? sentences.map((s) => <p key={s}>{s}</p>) : <p className="empty">{t('farmsNone')}</p>}
        {answer.unreliable > 0 && <p className="note">{t('farmsShort', { n: answer.unreliable })}</p>}
      </section>
      <Card title={t('allFigures')}>
        <DataTable columns={columns} rows={rows} rowKey={(r) => r.farm.id} file={`farms-${stage}-${today}`} />
        {rows.some((r) => r.costIncomplete) && <p className="warning-note">{t('incompleteNote')}</p>}
        <Meanings
          metrics={[
            [t('m_fcr'), 'h_fcr'],
            [t('m_costPerKg'), 'h_costPerKg'],
            [costName, 'h_cost'],
            [t('m_revenue'), 'h_revenue'],
            [profitName, 'h_profitOne'],
            [perAcreName, 'h_perAcreAll'],
          ]}
        />
      </Card>
      <div className="two">
        {chart(`${perAcreName}${isRunning ? ` (${t('estimate')})` : ''}`, (r) => r.profitPerAcrePaise, rupees)}
        {chart(`${t('m_costPerKg')}${isRunning ? ` (${t('estimate')})` : ''}`, (r) => r.costPerKgPaise, rupeesExact)}
      </div>
    </>
  );
}
