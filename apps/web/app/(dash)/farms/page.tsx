'use client';

import { FarmRollup, farmRollups } from '@aquaflow/farm';
import { useState } from 'react';
import { Bars } from '../../../components/charts';
import { useFarmData } from '../../../components/data';
import { Card, Choice, Column, DataTable, PageHead } from '../../../components/ui';
import { useView } from '../../../components/view';
import { number, rupees, rupeesExact, rupeesShort } from '../../../lib/format';

type Stage = 'closed' | 'running';

export default function Farms() {
  const { t } = useView();
  // Every farm is shown: this page exists to compare them.
  const { allViews, today } = useFarmData();
  const [stage, setStage] = useState<Stage>('closed');
  const rows = farmRollups(allViews.filter((v) => v.summary.closed === (stage === 'closed')));

  const money = (value: number | null, format = rupees) => (value === null ? '–' : format(value));
  const rupeeValue = (paise: number | null) => (paise === null ? null : paise / 100);
  const columns: Column<FarmRollup>[] = [
    { key: 'farm', label: t('farm'), render: (r) => r.farm.name, csv: (r) => r.farm.name },
    { key: 'crops', label: t('crops'), align: 'right', render: (r) => r.crops, csv: (r) => r.crops },
    {
      key: 'ratios',
      label: t('cropsInRatios'),
      align: 'right',
      render: (r) => r.cropsInRatios,
      csv: (r) => r.cropsInRatios,
    },
    { key: 'area', label: t('area'), align: 'right', render: (r) => number(r.areaAcres), csv: (r) => r.areaAcres },
    {
      key: 'fcr',
      label: t('m_fcr'),
      align: 'right',
      render: (r) => (r.fcr === null ? '–' : number(r.fcr)),
      csv: (r) => r.fcr,
    },
    {
      key: 'costPerKg',
      label: t('m_costPerKg'),
      align: 'right',
      render: (r) => money(r.costPerKgPaise, rupeesExact),
      csv: (r) => rupeeValue(r.costPerKgPaise),
    },
    {
      key: 'cost',
      label: t('m_cost'),
      align: 'right',
      render: (r) => rupees(r.costPaise),
      csv: (r) => r.costPaise / 100,
    },
    {
      key: 'revenue',
      label: t('m_revenue'),
      align: 'right',
      render: (r) => rupees(r.revenuePaise),
      csv: (r) => r.revenuePaise / 100,
    },
    {
      key: 'profit',
      label: t('m_profit'),
      align: 'right',
      render: (r) => money(r.profitPaise),
      csv: (r) => rupeeValue(r.profitPaise),
    },
    {
      key: 'ppa',
      label: t('m_profitPerAcre'),
      align: 'right',
      render: (r) => money(r.profitPerAcrePaise),
      csv: (r) => rupeeValue(r.profitPerAcrePaise),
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
      <PageHead title={t('navFarms')} note={t('weightedNote')}>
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
      {stage === 'running' && <p className="note">≈ {t('estimateNote')}</p>}
      <div className="two">
        {chart(t('m_profitPerAcre'), (r) => r.profitPerAcrePaise, rupeesShort)}
        {chart(t('m_costPerKg'), (r) => r.costPerKgPaise, rupeesExact)}
      </div>
      <Card>
        <DataTable columns={columns} rows={rows} rowKey={(r) => r.farm.id} file={`farms-${stage}-${today}`} />
        {rows.some((r) => r.costIncomplete) && <p className="warning-note">{t('incompleteNote')}</p>}
      </Card>
    </>
  );
}
