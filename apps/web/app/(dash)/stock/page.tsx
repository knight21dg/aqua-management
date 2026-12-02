'use client';

import { addDays, expiringPurchases, PondUse, pondUse, StockLine } from '@aquaflow/farm';
import { useState } from 'react';
import { useFarmData } from '../../../components/data';
import { FarmFilter, useNames } from '../../../components/domain';
import { Badge, Card, Column, DataTable, PageHead, Select } from '../../../components/ui';
import { useView } from '../../../components/view';
import { number, rupees } from '../../../lib/format';

type Expiring = ReturnType<typeof expiringPurchases>[number];

export default function Stock() {
  const { t } = useView();
  const { data, stock, farmId, today } = useFarmData();
  const names = useNames();
  const [period, setPeriod] = useState('0');
  const here = (farm: string) => !farmId || farm === farmId;

  const product = (id: string) => data.nameOf('product', id);
  const amount = (productId: string, thousandths: number) =>
    `${number(thousandths / 1000)} ${data.find('product', productId)?.unit ?? ''}`;

  const stockColumns: Column<StockLine>[] = [
    { key: 'farm', label: t('farm'), render: (l) => data.nameOf('farm', l.farmId), csv: (l) => data.nameOf('farm', l.farmId) },
    { key: 'product', label: t('product'), render: (l) => product(l.productId), csv: (l) => product(l.productId) },
    {
      key: 'quantity',
      label: t('quantity'),
      align: 'right',
      render: (l) => amount(l.productId, l.quantity),
      csv: (l) => l.quantity / 1000,
    },
    {
      key: 'value',
      label: t('value'),
      align: 'right',
      render: (l) => rupees(l.valuePaise),
      csv: (l) => l.valuePaise / 100,
    },
    {
      key: 'short',
      label: t('usedUnbought'),
      align: 'right',
      render: (l) =>
        l.shortQuantity ? <Badge tone="warning">{amount(l.productId, l.shortQuantity)}</Badge> : '–',
      csv: (l) => l.shortQuantity / 1000,
    },
  ];

  const pondName = (u: PondUse) => names.pond(data.find('pond', u.pondId)!);
  const useColumns: Column<PondUse>[] = [
    { key: 'pond', label: t('pond'), render: pondName, csv: pondName },
    { key: 'product', label: t('product'), render: (u) => product(u.productId), csv: (u) => product(u.productId) },
    {
      key: 'quantity',
      label: t('quantity'),
      align: 'right',
      render: (u) => amount(u.productId, u.quantity),
      csv: (u) => u.quantity / 1000,
    },
    {
      key: 'value',
      label: t('value'),
      align: 'right',
      render: (u) => (
        <>
          {rupees(u.costPaise)}
          {u.incomplete && (
            <abbr className="flag" title={t('incompleteNote')}>
              !
            </abbr>
          )}
        </>
      ),
      csv: (u) => u.costPaise / 100,
    },
  ];

  const expiryColumns: Column<Expiring>[] = [
    {
      key: 'date',
      label: t('expiryDate'),
      render: (e) => (
        <>
          {e.expiryDate} {e.expired && <Badge tone="critical">{t('expired')}</Badge>}
        </>
      ),
      csv: (e) => e.expiryDate,
    },
    { key: 'farm', label: t('farm'), render: (e) => data.nameOf('farm', e.farmId), csv: (e) => data.nameOf('farm', e.farmId) },
    { key: 'product', label: t('product'), render: (e) => product(e.productId), csv: (e) => product(e.productId) },
    { key: 'batch', label: t('batch'), render: (e) => e.batchNo ?? '–', csv: (e) => e.batchNo },
    {
      key: 'quantity',
      label: t('quantity'),
      align: 'right',
      render: (e) => amount(e.productId, e.quantity),
      csv: (e) => e.quantity / 1000,
    },
  ];

  const from = period === '0' ? '' : addDays(today, -Number(period));

  return (
    <>
      <PageHead title={t('navStock')}>
        <FarmFilter />
      </PageHead>
      <Card title={t('stockNow')}>
        <DataTable
          columns={stockColumns}
          rows={stock.lines.filter((l) => here(l.farmId))}
          rowKey={(l) => `${l.farmId}/${l.productId}`}
          file={`stock-${today}`}
        />
      </Card>
      <Card title={t('pondUse')}>
        <Select
          label={t('period')}
          value={period}
          onChange={setPeriod}
          options={[
            ['0', t('allTime')],
            ['30', t('lastDays', { n: 30 })],
            ['90', t('lastDays', { n: 90 })],
          ]}
        />
        <DataTable
          columns={useColumns}
          rows={pondUse(data, stock, from).filter((u) => here(data.find('pond', u.pondId)?.farmId ?? ''))}
          rowKey={(u) => `${u.pondId}/${u.productId}`}
          file={`stock-use-${today}`}
        />
      </Card>
      <Card title={t('expiry')} note={t('expiryNote')}>
        <DataTable
          columns={expiryColumns}
          rows={expiringPurchases(data, today).filter((e) => here(e.farmId))}
          rowKey={(e) => e.id}
          file={`expiry-${today}`}
        />
      </Card>
    </>
  );
}
