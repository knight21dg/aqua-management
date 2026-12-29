'use client';

import {
  buyerDues,
  buyerEntries,
  costBreakdown,
  CropView,
  dealerDues,
  dealerEntries,
  groupTotals,
  metricByKey,
  Money,
  saleOf,
  SharedCost,
  sharedCosts,
  sharedMark,
  Total,
} from '@aquaflow/farm';
import Link from 'next/link';
import { useState } from 'react';
import { Bars } from '../../../components/charts';
import {
  AddDealer,
  AddExpense,
  AddSharedCost,
  ChangeMoney,
  NameBuyer,
  PayDealer,
  ReceivePayment,
  RemoveShared,
  SetPrice,
  useMayChange,
} from '../../../components/actions';
import { useFarmData } from '../../../components/data';
import { DuesStat, Figure, PondName, useMeasureName, useNames, useUnits } from '../../../components/domain';
import { useAuthor } from '../../../components/entries';
import { Card, Choice, Column, DataTable, PageHead, Select, Stat, Stats } from '../../../components/ui';
import { useView } from '../../../components/view';
import { bare, forCsv, number, rupees } from '../../../lib/format';
import type { Key } from '../../../lib/i18n';

type Stage = 'running' | 'closed' | 'all';

export default function MoneyPage() {
  const { t } = useView();
  const { data, stock, views, today, can } = useFarmData();
  const author = useAuthor();
  const mayChange = useMayChange();
  const names = useNames();
  const measureName = useMeasureName();
  const { head, metricHead } = useUnits();
  const [stage, setStage] = useState<Stage>('all');
  const [dealerId, setDealerId] = useState('');
  const [buyerId, setBuyerId] = useState('');
  const closed = views.filter((v) => v.summary.closed);
  const running = views.filter((v) => !v.summary.closed);
  const counted = stage === 'all' ? views : stage === 'closed' ? closed : running;
  const totals = { running: groupTotals(running), closed: groupTotals(closed) };
  const dues = dealerDues(data);
  const dealer = dealerId || dues.dealers[0]?.dealer.id || '';

  const figure = (label: string, help: Key, total: Total, from: Key, href: string, short = false) => (
    <Stat
      label={label}
      help={t(help)}
      href={href}
      value={total.value === null ? '–' : rupees(total.value)}
      basis={
        total.value === null
          ? t('noFigure')
          : total.counted < total.of
            ? t(from, { n: total.counted, total: total.of })
            : undefined
      }
      warning={short ? t('incomplete') : undefined}
    />
  );

  const columns = (keys: readonly string[], isRunning = false): Column<CropView>[] => [
    {
      key: 'crop',
      label: t('crop'),
      render: (v) => <PondName pond={v.pond} href={`/crops/${v.crop.id}`} under={v.crop.stockingDate ?? v.crop.startDate} />,
      csv: (v) => names.crop(v),
    },
    ...keys.map((key): Column<CropView> => {
      const m = metricByKey(key);
      return {
        key,
        label: metricHead(m, measureName(key, isRunning)),
        align: 'right',
        render: (v) => <Figure metric={m} value={m.value(v)} view={v} />,
        csv: (v) => forCsv(m.unit, m.value(v)),
      };
    }),
  ];

  const dealerColumns: Column<(typeof dues.dealers)[number]>[] = [
    { key: 'dealer', label: t('dealer'), render: (d) => d.dealer.name, csv: (d) => d.dealer.name },
    {
      key: 'owed',
      label: head(t('owed'), 'paise'),
      align: 'right',
      render: (d) => (
        <>
          {bare('paise', d.paise)}
          {d.paise < 0 && <small>{t('paidAhead')}</small>}
        </>
      ),
      csv: (d) => d.paise / 100,
    },
  ];

  const kind = (m: Money) => (m.type === 'purchase' ? t('purchase') : t('payment'));
  // A payment reduces what is owed.
  const paise = (m: Money) => (m.type === 'purchase' ? (m.data.totalPaise as number) : -(m.data.amountPaise as number));
  const ledgerColumns: Column<Money>[] = [
    { key: 'date', label: t('date'), render: (m) => m.localDate, csv: (m) => m.localDate },
    { key: 'type', label: t('type'), render: kind, csv: kind },
    {
      key: 'amount',
      label: head(t('amount'), 'paise'),
      align: 'right',
      render: (m) => bare('paise', paise(m)),
      csv: (m) => paise(m) / 100,
    },
  ];

  const changeColumn = (rows: Money[], about: (m: Money) => string): Column<Money>[] =>
    rows.some((m) => mayChange('money', m))
      ? [{ key: 'change', label: t('action'), fixed: true, render: (m) => <ChangeMoney row={m} about={about(m)} /> }]
      : [];
  const ledger = dealer ? dealerEntries(data, dealer) : [];

  // Newest first, of the chosen farm.
  const cropOf = (m: Money) => views.find((v) => v.crop.id === m.cropId);
  const expenses = data.activeMoney.filter((m) => m.type === 'expense' && cropOf(m)).reverse();
  const category = (m: Money) => t(`c_${m.data.category}` as Key);
  const note = (m: Money) => [sharedMark(m) && t('sharedShare'), m.data.note].filter(Boolean).join(' · ');
  const spent = (m: Money) => m.data.amountPaise as number;
  const expenseColumns: Column<Money>[] = [
    { key: 'date', label: t('date'), render: (m) => m.localDate, csv: (m) => m.localDate },
    { key: 'pond', label: t('pond'), render: (m) => <PondName pond={cropOf(m)!.pond} href={`/crops/${m.cropId}`} />, csv: (m) => names.crop(cropOf(m)!) },
    { key: 'category', label: t('category'), render: category, csv: category },
    { key: 'amount', label: head(t('amount'), 'paise'), align: 'right', render: (m) => bare('paise', spent(m)), csv: (m) => spent(m) / 100 },
    { key: 'note', label: t('note'), render: note, csv: note },
    { key: 'by', label: t('enteredBy'), render: author, csv: author },
    ...changeColumn(expenses, (m) => `${cropOf(m)!.pond.name} · ${category(m)} · ${rupees(spent(m))} · ${m.localDate}`),
  ];

  // Farm bills, each with its share for every pond.
  const bills = sharedCosts(data).filter((b) => b.shares.some(cropOf));
  const farmOf = (b: SharedCost) => data.nameOf('farm', data.find('pond', data.find('crop', b.shares[0]!.cropId)?.pondId)?.farmId);
  const billName = (b: SharedCost) => [t(`c_${b.category}` as Key), b.note].filter(Boolean).join(' · ');
  const shareText = (b: SharedCost) =>
    b.shares
      .map((m) => `${data.nameOf('pond', data.find('crop', m.cropId)?.pondId)}: ${rupees(spent(m))}`)
      .sort((x, y) => x.localeCompare(y, undefined, { numeric: true }))
      .join(', ');
  const billColumns: Column<SharedCost>[] = [
    { key: 'date', label: t('date'), render: (b) => b.localDate, csv: (b) => b.localDate },
    { key: 'farm', label: t('farm'), render: farmOf, csv: farmOf },
    { key: 'category', label: t('category'), render: billName, csv: billName },
    { key: 'amount', label: head(t('amount'), 'paise'), align: 'right', render: (b) => bare('paise', b.paise), csv: (b) => b.paise / 100 },
    {
      key: 'shares',
      label: t('sharesOf'),
      render: (b) => (
        <span className="detail">
          {shareText(b)}
          <small>{t(`split_${b.by}`)}</small>
        </span>
      ),
      csv: shareText,
    },
    ...(can('money.edit')
      ? [{ key: 'change', label: t('action'), fixed: true, render: (b: SharedCost) => <RemoveShared bill={b} about={`${farmOf(b)} · ${billName(b)} · ${rupees(b.paise)} · ${b.localDate}`} /> }]
      : []),
  ];

  // Harvests sold, newest first, of the chosen farm.
  const sales = data.activeMoney.filter((m) => m.type === 'harvest_money' && cropOf(m)).reverse();
  const kilos = (m: Money) => ((data.find('record', m.recordId)?.data.weightG as number | undefined) ?? 0) / 1000;
  const buyerName = (m: Money) => data.find('party', m.data.buyerId as string)?.name ?? '';
  const typedBuyer = (m: Money) => (data.find('record', m.recordId)?.data.buyer as string | undefined) ?? '';
  const saleColumns: Column<Money>[] = [
    { key: 'date', label: t('date'), render: (m) => m.localDate, csv: (m) => m.localDate },
    { key: 'pond', label: t('pond'), render: (m) => <PondName pond={cropOf(m)!.pond} href={`/crops/${m.cropId}`} />, csv: (m) => names.crop(cropOf(m)!) },
    { key: 'kg', label: t('harvestKg'), align: 'right', render: (m) => number(kilos(m)), csv: kilos },
    { key: 'amount', label: head(t('amount'), 'paise'), align: 'right', render: (m) => bare('paise', saleOf(data, m)), csv: (m) => saleOf(data, m) / 100 },
    {
      key: 'buyer',
      label: t('buyer'),
      render: (m) =>
        buyerName(m) || (
          <>
            {typedBuyer(m) || '–'}
            <small>{t('buyerNotChosen')}</small>
          </>
        ),
      csv: (m) => buyerName(m) || typedBuyer(m),
    },
    ...(can('money.edit')
      ? [{ key: 'change', label: t('action'), fixed: true, render: (m: Money) => <NameBuyer sale={m} about={`${cropOf(m)!.pond.name} · ${rupees(saleOf(data, m))} · ${m.localDate}`} /> }]
      : []),
  ];

  const owing = buyerDues(data);
  const buyer = buyerId || owing.buyers[0]?.buyer.id || '';
  const buyerColumns: Column<(typeof owing.buyers)[number]>[] = [
    { key: 'buyer', label: t('buyer'), render: (b) => b.buyer.name, csv: (b) => b.buyer.name },
    {
      key: 'owes',
      label: head(t('owesUs'), 'paise'),
      align: 'right',
      render: (b) => (
        <>
          {bare('paise', b.paise)}
          {b.paise < 0 && <small>{t('paidAhead')}</small>}
        </>
      ),
      csv: (b) => b.paise / 100,
    },
  ];
  const received = buyer ? buyerEntries(data, buyer) : [];
  const saleKind = (m: Money) => (m.type === 'harvest_money' ? t('sale') : t('payment'));
  const salePaise = (m: Money) => (m.type === 'harvest_money' ? saleOf(data, m) : -spent(m));
  const buyerLedger: Column<Money>[] = [
    { key: 'date', label: t('date'), render: (m) => m.localDate, csv: (m) => m.localDate },
    { key: 'type', label: t('type'), render: saleKind, csv: saleKind },
    { key: 'amount', label: head(t('amount'), 'paise'), align: 'right', render: (m) => bare('paise', salePaise(m)), csv: (m) => salePaise(m) / 100 },
    ...changeColumn(received, (m) => `${saleKind(m)} · ${buyerName(m)} · ${rupees(Math.abs(salePaise(m)))} · ${m.localDate}`),
  ];

  const incomplete = (list: CropView[]) => list.some((v) => v.summary.costIncomplete);

  return (
    <>
      <PageHead title={t('navMoney')}>
        <AddExpense />
        <AddSharedCost />
        <ReceivePayment />
        <PayDealer />
        <SetPrice />
        <AddDealer />
      </PageHead>

      <Stats>
        <DuesStat />
        <Stat
          label={t('k_buyersOwe')}
          value={rupees(owing.owedPaise)}
          help={t('h_buyersOwe')}
          href="#buyers"
          basis={owing.advancePaise > 0 ? t('buyerAdvance', { amount: rupees(owing.advancePaise) }) : undefined}
        />
        {figure(t('k_costRunning'), 'h_costRunning', totals.running.costPaise, 'fromCrops', '#expenses', incomplete(running))}
        {figure(t('k_expected'), 'h_expected', totals.running.profitPaise, 'fromPonds', '#running', incomplete(running))}
        {figure(t('k_cost'), 'h_cost', totals.closed.costPaise, 'fromCrops', '#expenses', incomplete(closed))}
        {figure(t('k_profit'), 'h_profit', totals.closed.profitPaise, 'fromCrops', '#finished', incomplete(closed))}
      </Stats>
      {incomplete(views) && <p className="warning-note">{t('incompleteNote')}</p>}

      <Card title={t('costByCategory')} note={t('costCategoryNote')}>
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
        <Bars
          format={rupees}
          bars={costBreakdown(
            data,
            stock,
            counted.map((v) => v.crop.id),
          ).map((r) => ({ id: r.category, label: t(`c_${r.category}`), value: r.paise }))}
        />
      </Card>

      <Card id="running" title={t('plRunning')} note={t('plRunningNote')}>
        <DataTable
          columns={columns(['cost', 'revenue', 'profit', 'profitPerAcre'], true)}
          rows={running}
          rowKey={(v) => v.crop.id}
          file={`profit-and-loss-running-${today}`}
          empty={t('noRunning')}
        />
      </Card>

      <Card id="finished" title={t('plFinished')}>
        <DataTable
          columns={columns(['cost', 'revenue', 'profit', 'profitPerAcre', 'roi'])}
          rows={closed}
          rowKey={(v) => v.crop.id}
          file={`profit-and-loss-finished-${today}`}
          empty={t('noFinished')}
        />
      </Card>

      <Card id="expenses" title={t('expenses')} note={t('expensesNote')}>
        <DataTable columns={expenseColumns} rows={expenses} rowKey={(m) => m.id} file={`expenses-${today}`} limit={10} empty={t('noExpenses')} />
      </Card>

      {bills.length > 0 && (
        <Card title={t('sharedCosts')} note={t('sharedCostsNote')}>
          <DataTable columns={billColumns} rows={bills} rowKey={(b) => b.id} file={`shared-costs-${today}`} limit={10} />
        </Card>
      )}

      <Card id="sales" title={t('sales')} note={t('salesNote')}>
        <DataTable columns={saleColumns} rows={sales} rowKey={(m) => m.id} file={`harvest-sales-${today}`} limit={10} empty={t('noSales')} />
      </Card>

      <div className="two">
        <Card id="buyers" title={t('buyers')} note={t('h_buyersOwe')}>
          <DataTable columns={buyerColumns} rows={owing.buyers} rowKey={(b) => b.buyer.id} file={`buyers-${today}`} empty={t('needBuyer')} />
        </Card>
        {buyer && (
          <Card title={t('buyerLedger')} note={t('buyerLedgerNote')}>
            <Select label={t('buyer')} value={buyer} onChange={setBuyerId} options={owing.buyers.map((b): [string, string] => [b.buyer.id, b.buyer.name])} />
            <div className="entries">
              <DataTable columns={buyerLedger} rows={received} rowKey={(m) => m.id} file={`buyer-ledger-${today}`} empty={t('noBuyerEntries')} more={<Link href={`/parties/${buyer}`}>{t('stTitle')}</Link>} />
            </div>
          </Card>
        )}
      </div>

      <div className="two">
        <Card id="dealers" title={t('dealers')} note={t('h_dues')}>
          <DataTable columns={dealerColumns} rows={dues.dealers} rowKey={(d) => d.dealer.id} file={`dealers-${today}`} empty={t('noDealers')} />
        </Card>
        {dealer && (
          <Card title={t('ledger')} note={t('ledgerNote')}>
            <Select
              label={t('dealer')}
              value={dealer}
              onChange={setDealerId}
              options={data.dealers.map((d): [string, string] => [d.id, d.name])}
            />
            <div className="entries">
              <DataTable
                columns={[...ledgerColumns, ...changeColumn(ledger, (m) => `${kind(m)} · ${data.nameOf('dealer', dealer)} · ${rupees(Math.abs(paise(m)))} · ${m.localDate}`)]}
                rows={ledger}
                rowKey={(m) => m.id}
                file={`ledger-${data.nameOf('dealer', dealer)}-${today}`}
                more={<Link href={`/parties/${dealer}`}>{t('stTitle')}</Link>}
              />
            </div>
          </Card>
        )}
      </div>
    </>
  );
}
