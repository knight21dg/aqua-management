'use client';

import { costBreakdown, CropView, Dealer, dealerBalance, dealerEntries, metricByKey, Money } from '@aquaflow/farm';
import Link from 'next/link';
import { useState } from 'react';
import { Bars } from '../../../components/charts';
import { useFarmData } from '../../../components/data';
import { FarmFilter, Figure, metricName, useNames } from '../../../components/domain';
import { Card, Choice, Column, DataTable, PageHead, Select } from '../../../components/ui';
import { useView } from '../../../components/view';
import { forCsv, rupees } from '../../../lib/format';

type Stage = 'running' | 'closed' | 'all';

export default function MoneyPage() {
  const { t } = useView();
  const { data, stock, views, today } = useFarmData();
  const names = useNames();
  const [stage, setStage] = useState<Stage>('all');
  const [dealerId, setDealerId] = useState('');
  const rows = views.filter((v) => stage === 'all' || v.summary.closed === (stage === 'closed'));
  const dealer = dealerId || data.dealers[0]?.id || '';

  const columns: Column<CropView>[] = [
    {
      key: 'crop',
      label: t('crop'),
      render: (v) => <Link href={`/crops/${v.crop.id}`}>{names.crop(v)}</Link>,
      csv: (v) => names.crop(v),
    },
    {
      key: 'stage',
      label: t('stage'),
      render: (v) => (v.summary.closed ? t('closed') : t('running')),
      csv: (v) => (v.summary.closed ? t('closed') : t('running')),
    },
    ...(['cost', 'revenue', 'profit', 'profitPerAcre', 'roi'] as const).map((key): Column<CropView> => {
      const m = metricByKey(key);
      return {
        key,
        label: t(metricName(key)),
        align: 'right',
        render: (v) => <Figure metric={m} value={m.value(v)} view={v} />,
        csv: (v) => forCsv(m.unit, m.value(v)),
      };
    }),
  ];

  const dealerColumns: Column<Dealer>[] = [
    { key: 'dealer', label: t('dealer'), render: (d) => d.name, csv: (d) => d.name },
    {
      key: 'owed',
      label: t('owed'),
      align: 'right',
      render: (d) => rupees(dealerBalance(data, d.id)),
      csv: (d) => dealerBalance(data, d.id) / 100,
    },
  ];

  const kind = (m: Money) => (m.type === 'purchase' ? t('purchase') : t('payment'));
  const paise = (m: Money) => (m.type === 'purchase' ? m.data.totalPaise : m.data.amountPaise) as number;
  const ledgerColumns: Column<Money>[] = [
    { key: 'date', label: t('date'), render: (m) => m.localDate, csv: (m) => m.localDate },
    { key: 'type', label: t('type'), render: kind, csv: kind },
    {
      key: 'amount',
      label: t('amount'),
      align: 'right',
      // A payment reduces what is owed.
      render: (m) => rupees(m.type === 'purchase' ? paise(m) : -paise(m)),
      csv: (m) => (m.type === 'purchase' ? paise(m) : -paise(m)) / 100,
    },
  ];

  return (
    <>
      <PageHead title={t('navMoney')}>
        <FarmFilter />
        <Choice<Stage>
          label={t('stage')}
          value={stage}
          onChange={setStage}
          options={[
            ['all', t('all')],
            ['running', t('running')],
            ['closed', t('closed')],
          ]}
        />
      </PageHead>

      <Card title={t('costByCategory')}>
        <Bars
          format={rupees}
          bars={costBreakdown(
            data,
            stock,
            rows.map((v) => v.crop.id),
          ).map((r) => ({ id: r.category, label: t(`c_${r.category}`), value: r.paise }))}
        />
      </Card>

      <Card title={t('profitAndLoss')} note={`≈ ${t('estimateNote')}`}>
        <DataTable columns={columns} rows={rows} rowKey={(v) => v.crop.id} file={`profit-and-loss-${today}`} />
        {rows.some((v) => v.summary.costIncomplete) && <p className="warning-note">{t('incompleteNote')}</p>}
      </Card>

      <div className="two">
        <Card title={t('dealers')}>
          <DataTable columns={dealerColumns} rows={data.dealers} rowKey={(d) => d.id} file={`dealers-${today}`} />
        </Card>
        {dealer && (
          <Card title={t('ledger')}>
            <Select
              label={t('dealer')}
              value={dealer}
              onChange={setDealerId}
              options={data.dealers.map((d): [string, string] => [d.id, d.name])}
            />
            <DataTable
              columns={ledgerColumns}
              rows={dealerEntries(data, dealer)}
              rowKey={(m) => m.id}
              file={`ledger-${data.nameOf('dealer', dealer)}-${today}`}
            />
          </Card>
        )}
      </div>
    </>
  );
}
