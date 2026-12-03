'use client';

import { addDays, expiringPurchases, PondUse, pondUse, StockLine, stockTotals } from '@aquaflow/farm';
import { useState } from 'react';
import { useFarmData } from '../../../components/data';
import { PondName, useNames, useQuantity, useUnits } from '../../../components/domain';
import { Badge, Card, Column, DataTable, PageHead, Select, Stat, Stats, Tone } from '../../../components/ui';
import { useView } from '../../../components/view';
import { bare, number, rupees } from '../../../lib/format';
import type { Key } from '../../../lib/i18n';

type Expiring = ReturnType<typeof expiringPurchases>[number];

const lineState = (l: StockLine): [Tone, Key] =>
  l.shortQuantity ? ['warning', 'stk_short'] : l.quantity > 0 ? ['good', 'stk_in'] : ['none', 'stk_out'];

export default function Stock() {
  const { t } = useView();
  const { data, stock, farmId, today } = useFarmData();
  const names = useNames();
  const { head } = useUnits();
  const [period, setPeriod] = useState('0');
  const here = (farm: string) => !farmId || farm === farmId;
  const totals = stockTotals(data, stock, today, farmId);

  const product = (id: string) => data.nameOf('product', id);
  const quantity = useQuantity();
  const amount = (productId: string, thousandths: number) => {
    const q = quantity(productId, thousandths);
    return `${q.quantity} ${q.unit}`;
  };
  const farmName = (id: string) => data.nameOf('farm', id);

  const stockColumns: Column<StockLine>[] = [
    {
      key: 'product',
      label: t('product'),
      render: (l) => (
        <span className="name">
          <span>{product(l.productId)}</span>
          <small>{farmName(l.farmId)}</small>
        </span>
      ),
      csv: (l) => product(l.productId),
    },
    {
      key: 'status',
      label: t('status'),
      render: (l) => <Badge tone={lineState(l)[0]}>{t(lineState(l)[1])}</Badge>,
      csv: (l) => t(lineState(l)[1]),
    },
    {
      key: 'quantity',
      label: t('quantity'),
      align: 'right',
      render: (l) => amount(l.productId, l.quantity),
      csv: (l) => l.quantity / 1000,
    },
    {
      key: 'value',
      label: head(t('value'), 'paise'),
      align: 'right',
      render: (l) => bare('paise', l.valuePaise),
      csv: (l) => l.valuePaise / 100,
    },
    {
      key: 'short',
      label: t('usedUnbought'),
      align: 'right',
      render: (l) => (l.shortQuantity ? amount(l.productId, l.shortQuantity) : '–'),
      csv: (l) => l.shortQuantity / 1000,
    },
    // The spreadsheet keeps the farm in a column of its own.
    { key: 'farm', label: t('farm'), csvOnly: true, render: (l) => farmName(l.farmId), csv: (l) => farmName(l.farmId) },
  ];

  const pondOf = (u: PondUse) => data.find('pond', u.pondId)!;
  const useColumns: Column<PondUse>[] = [
    {
      key: 'pond',
      label: t('pond'),
      render: (u) => <PondName pond={pondOf(u)} />,
      csv: (u) => names.pond(pondOf(u)),
    },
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
      label: head(t('value'), 'paise'),
      align: 'right',
      render: (u) => (
        <>
          {bare('paise', u.costPaise)}
          {u.incomplete && <small className="short-cost">{t('incomplete')}</small>}
        </>
      ),
      csv: (u) => u.costPaise / 100,
    },
  ];

  const expiryState = (e: Expiring): Key => (e.expired ? 'expired' : 'stk_soon');
  const expiryColumns: Column<Expiring>[] = [
    {
      key: 'product',
      label: t('product'),
      render: (e) => (
        <span className="name">
          <span>{product(e.productId)}</span>
          <small>{farmName(e.farmId)}</small>
        </span>
      ),
      csv: (e) => product(e.productId),
    },
    {
      key: 'status',
      label: t('status'),
      render: (e) => <Badge tone={e.expired ? 'critical' : 'warning'}>{t(expiryState(e))}</Badge>,
      csv: (e) => t(expiryState(e)),
    },
    { key: 'date', label: t('expiryDate'), render: (e) => e.expiryDate, csv: (e) => e.expiryDate },
    { key: 'batch', label: t('batch'), render: (e) => e.batchNo ?? '–', csv: (e) => e.batchNo },
    {
      key: 'quantity',
      label: t('quantity'),
      align: 'right',
      render: (e) => amount(e.productId, e.quantity),
      csv: (e) => e.quantity / 1000,
    },
    { key: 'farm', label: t('farm'), csvOnly: true, render: (e) => farmName(e.farmId), csv: (e) => farmName(e.farmId) },
  ];

  const from = period === '0' ? '' : addDays(today, -Number(period));
  const count = (label: Key, n: number, help: string) => <Stat label={t(label)} value={number(n)} help={help} />;

  return (
    <>
      <PageHead title={t('navStock')} />
      <Stats>
        <Stat label={t('k_storeValue')} value={rupees(totals.valuePaise)} help={t('h_storeValue')} />
        {count('k_inStore', totals.linesInStore, t('h_inStore', { n: totals.productsInStore }))}
        {count('k_short', totals.linesShort, t('h_short'))}
        {count('k_expired', totals.expired, t('h_expired'))}
        {count('k_expiring', totals.expiringSoon, t('h_expiring'))}
      </Stats>
      <Card title={t('stockNow')}>
        <DataTable
          columns={stockColumns}
          rows={stock.lines.filter((l) => here(l.farmId))}
          rowKey={(l) => `${l.farmId}/${l.productId}`}
          file={`stock-${today}`}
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
    </>
  );
}
