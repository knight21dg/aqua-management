'use client';

import { addDays, expiringPurchases, Fact, feedDaysLeft, LOW_FEED_DAYS, lowStock, PondUse, pondUse, StockLine, stockTotals } from '@aquaflow/farm';
import Link from 'next/link';
import { useState } from 'react';
import { AddDelivery, AddPrice, AddProduct, ChangeEntry, CountStock, IssueStock, useMayChange } from '../../../components/actions';
import { ProductMark } from '../../../components/medicine';
import { EditProduct } from '../../../components/manage-actions';
import { useFarmData } from '../../../components/data';
import { useAuthor } from '../../../components/entries';
import { PondName, useNames, useQuantity, useUnits } from '../../../components/domain';
import { Badge, Card, Column, DataTable, PageHead, Select, Stat, Stats, Tone } from '../../../components/ui';
import { useView } from '../../../components/view';
import { useWork } from '../../../components/work';
import { bare, number, rupees } from '../../../lib/format';
import type { Key } from '../../../lib/i18n';
import { productHref } from '../../../lib/records';

type Expiring = ReturnType<typeof expiringPurchases>[number];

const lineState = (l: StockLine, low: boolean): [Tone, Key] =>
  l.shortQuantity ? ['warning', 'stk_short'] : low ? ['critical', l.quantity ? 'stk_low' : 'stk_none'] : l.quantity > 0 ? ['good', 'stk_in'] : ['none', 'stk_out'];

export default function Stock() {
  const { t } = useView();
  const { data, stock, farmId, today, can } = useFarmData();
  // Quantities are for the store; what they cost is for those who may see money.
  const money = can('money.view');
  const { unpriced } = useWork();
  const names = useNames();
  const { head } = useUnits();
  const [period, setPeriod] = useState('0');
  const here = (farm: string) => !farmId || farm === farmId;
  const totals = stockTotals(data, stock, today, farmId);

  const lowLines = new Set(lowStock(data, stock, today).map((l) => `${l.farmId}/${l.productId}`));
  const state = (l: StockLine) => lineState(l, lowLines.has(`${l.farmId}/${l.productId}`));
  const daysLeft = (l: StockLine) => feedDaysLeft(data, l, today);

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
          <Link href={productHref(l.productId, l.farmId)}>{product(l.productId)}</Link>
          <small>{farmName(l.farmId)}</small>
        </span>
      ),
      csv: (l) => product(l.productId),
    },
    {
      key: 'status',
      label: t('status'),
      render: (l) => <Badge tone={state(l)[0]}>{t(state(l)[1])}</Badge>,
      csv: (l) => t(state(l)[1]),
    },
    {
      key: 'quantity',
      label: t('quantity'),
      align: 'right',
      render: (l) => amount(l.productId, l.quantity),
      csv: (l) => l.quantity / 1000,
    },
    {
      key: 'days',
      label: t('enoughFor'),
      align: 'right',
      render: (l) => {
        const n = daysLeft(l);
        return n === null ? '–' : t('nDays', { n: number(n) });
      },
      csv: daysLeft,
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

  const moneyOnly = <Row,>(columns: Column<Row>[]) => (money ? columns : columns.filter((c) => c.key !== 'value'));

  const deliveries = data.activeRecords.filter((r) => r.type === 'receipt' && here(r.farmId!)).reverse();
  const received = (r: Fact) => amount(r.data.productId as string, r.data.quantity as number);
  const about = (r: Fact) => `${product(r.data.productId as string)} · ${received(r)} · ${r.localDate}`;
  const deliveryColumns: Column<Fact>[] = [
    { key: 'date', label: t('date'), render: (r) => r.localDate, csv: (r) => r.localDate },
    {
      key: 'product',
      label: t('product'),
      render: (r) => (
        <span className="name">
          <span>{product(r.data.productId as string)}</span>
          <small>{farmName(r.farmId!)}</small>
        </span>
      ),
      csv: (r) => product(r.data.productId as string),
    },
    { key: 'quantity', label: t('quantity'), align: 'right', render: received, csv: (r) => (r.data.quantity as number) / 1000 },
    {
      key: 'batch',
      label: t('batch'),
      render: (r) => (r.data.batchNo as string | undefined) ?? '–',
      csv: (r) => (r.data.batchNo as string | undefined) ?? null,
    },
    { key: 'farm', label: t('farm'), csvOnly: true, render: (r) => farmName(r.farmId!), csv: (r) => farmName(r.farmId!) },
  ];
  const waitingColumns: Column<Fact>[] = [
    ...deliveryColumns,
    ...(can('money.edit') ? [{ key: 'price', label: t('action'), render: (r: Fact) => <AddPrice record={r} about={about(r)} /> }] : []),
  ];

  const mayChange = useMayChange();
  const changeColumns: Column<Fact>[] = deliveries.some((r) => mayChange('record', r))
    ? [{ key: 'change', label: t('action'), fixed: true, render: (r) => <ChangeEntry record={r} about={about(r)} /> }]
    : [];

  const author = useAuthor();
  const counts = data.activeRecords.filter((r) => r.type === 'count' && here(r.farmId!)).reverse();
  const result = (r: Fact) => stock.counts.get(r.id)!;
  const signed = (r: Fact) => {
    const { difference } = result(r);
    return `${difference > 0 ? '+' : difference < 0 ? '−' : ''}${amount(r.data.productId as string, Math.abs(difference))}`;
  };
  const why = (r: Fact) => [r.data.reason && t(`cr_${r.data.reason}` as Key), r.data.note].filter(Boolean).join(' · ');
  const [dateColumn, productColumn] = deliveryColumns as [Column<Fact>, Column<Fact>];
  const countColumns: Column<Fact>[] = [
    dateColumn,
    productColumn,
    { key: 'quantity', label: t('counted'), align: 'right', render: received, csv: (r) => (r.data.quantity as number) / 1000 },
    { key: 'difference', label: t('difference'), align: 'right', render: signed, csv: (r) => result(r).difference / 1000 },
    { key: 'value', label: head(t('valueLost'), 'paise'), align: 'right', render: (r) => bare('paise', result(r).lossPaise), csv: (r) => result(r).lossPaise / 100 },
    { key: 'why', label: t('reason'), render: (r) => why(r) || '–', csv: why },
    { key: 'by', label: t('enteredBy'), render: (r) => author(r) || '–', csv: author },
    { key: 'farm', label: t('farm'), csvOnly: true, render: (r) => farmName(r.farmId!), csv: (r) => farmName(r.farmId!) },
    ...(counts.some((r) => mayChange('record', r))
      ? [{ key: 'change', label: t('action'), fixed: true, render: (r: Fact) => <ChangeEntry record={r} about={about(r)} /> }]
      : []),
  ];

  const from = period === '0' ? '' : addDays(today, -Number(period));
  const count = (label: Key, n: number, help: string, href = '#stock-now') => <Stat label={t(label)} value={number(n)} help={help} href={href} />;

  return (
    <>
      <PageHead title={t('navStock')}>
        <AddDelivery />
        <IssueStock />
        <CountStock />
        <AddProduct />
      </PageHead>
      <Stats>
        {money && <Stat label={t('k_storeValue')} value={rupees(totals.valuePaise)} help={t('h_storeValue')} href="#stock-now" />}
        {count('k_inStore', totals.linesInStore, t('h_inStore', { n: totals.productsInStore }))}
        {count('k_low', totals.low, t('h_low', { n: LOW_FEED_DAYS }))}
        {count('k_short', totals.linesShort, t('h_short'))}
        {count('k_expired', totals.expired, t('h_expired'), '#expiry')}
        {count('k_expiring', totals.expiringSoon, t('h_expiring'), '#expiry')}
      </Stats>
      {money && unpriced.length > 0 && (
        <Card title={t('waitingPrice')} note={t('waitingPriceNote')}>
          <DataTable columns={waitingColumns} rows={unpriced} rowKey={(r) => r.id} file={`waiting-for-price-${today}`} />
        </Card>
      )}
      {can('stock.manage') && data.products.length > 0 && (
        <Card title={t('products')} note={t('productsNote', { n: LOW_FEED_DAYS })}>
          <ul className="plain">
            {data.products.map((p) => (
              <li key={p.id} className="table-actions">
                <span>
                  {p.name} <ProductMark product={p} />{' '}
                  <small>
                    {[t(`pt_${p.type}` as Key), p.ingredients, p.minQuantity && t('warnsAt', { amount: amount(p.id, p.minQuantity) })].filter(Boolean).join(' · ')}
                  </small>
                </span>
                <EditProduct product={p} />
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card id="stock-now" title={t('stockNow')}>
        <DataTable
          columns={moneyOnly(stockColumns)}
          rows={stock.lines.filter((l) => here(l.farmId))}
          rowKey={(l) => `${l.farmId}/${l.productId}`}
          file={`stock-${today}`}
        />
      </Card>
      <Card title={t('deliveries')}>
        <DataTable
          columns={[...deliveryColumns, ...changeColumns]}
          rows={deliveries}
          rowKey={(r) => r.id}
          file={`deliveries-${today}`}
          limit={8}
          empty={t('noDeliveries')}
        />
      </Card>
      {counts.length > 0 && (
        <Card title={t('stockCounts')} note={t('stockCountsNote')}>
          <DataTable columns={moneyOnly(countColumns)} rows={counts} rowKey={(r) => r.id} file={`stock-counts-${today}`} limit={8} />
        </Card>
      )}
      <Card id="expiry" title={t('expiry')} note={t('expiryNote')}>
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
          columns={moneyOnly(useColumns)}
          rows={pondUse(data, stock, from).filter((u) => here(data.find('pond', u.pondId)?.farmId ?? ''))}
          rowKey={(u) => `${u.pondId}/${u.productId}`}
          file={`stock-use-${today}`}
        />
      </Card>
    </>
  );
}
