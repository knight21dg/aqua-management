'use client';

import {
  costBreakdown,
  CropView,
  dealerDues,
  dealerEntries,
  groupTotals,
  metricByKey,
  Money,
  Total,
} from '@aquaflow/farm';
import { useState } from 'react';
import { Bars } from '../../../components/charts';
import { AddDealer, AddExpense, ChangeMoney, PayDealer, SetPrice, useMayChange } from '../../../components/actions';
import { useFarmData } from '../../../components/data';
import { DuesStat, Figure, PondName, useMeasureName, useNames, useUnits } from '../../../components/domain';
import { useAuthor } from '../../../components/entries';
import { Card, Choice, Column, DataTable, PageHead, Select, Stat, Stats } from '../../../components/ui';
import { useView } from '../../../components/view';
import { bare, forCsv, rupees } from '../../../lib/format';
import type { Key } from '../../../lib/i18n';

type Stage = 'running' | 'closed' | 'all';

export default function MoneyPage() {
  const { t } = useView();
  const { data, stock, views, today } = useFarmData();
  const author = useAuthor();
  const mayChange = useMayChange();
  const names = useNames();
  const measureName = useMeasureName();
  const { head, metricHead } = useUnits();
  const [stage, setStage] = useState<Stage>('all');
  const [dealerId, setDealerId] = useState('');
  const closed = views.filter((v) => v.summary.closed);
  const running = views.filter((v) => !v.summary.closed);
  const counted = stage === 'all' ? views : stage === 'closed' ? closed : running;
  const totals = { running: groupTotals(running), closed: groupTotals(closed) };
  const dues = dealerDues(data);
  const dealer = dealerId || dues.dealers[0]?.dealer.id || '';

  const figure = (label: string, help: Key, total: Total, from: Key, short = false) => (
    <Stat
      label={label}
      help={t(help)}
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
  const note = (m: Money) => (m.data.note as string | undefined) ?? '';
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

  const incomplete = (list: CropView[]) => list.some((v) => v.summary.costIncomplete);

  return (
    <>
      <PageHead title={t('navMoney')}>
        <AddExpense />
        <PayDealer />
        <SetPrice />
        <AddDealer />
      </PageHead>

      <Stats>
        <DuesStat />
        {figure(t('k_costRunning'), 'h_costRunning', totals.running.costPaise, 'fromCrops', incomplete(running))}
        {figure(t('k_expected'), 'h_expected', totals.running.profitPaise, 'fromPonds', incomplete(running))}
        {figure(t('k_cost'), 'h_cost', totals.closed.costPaise, 'fromCrops', incomplete(closed))}
        {figure(t('k_profit'), 'h_profit', totals.closed.profitPaise, 'fromCrops', incomplete(closed))}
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

      <Card title={t('plRunning')} note={t('plRunningNote')}>
        <DataTable
          columns={columns(['cost', 'revenue', 'profit', 'profitPerAcre'], true)}
          rows={running}
          rowKey={(v) => v.crop.id}
          file={`profit-and-loss-running-${today}`}
          empty={t('noRunning')}
        />
      </Card>

      <Card title={t('plFinished')}>
        <DataTable
          columns={columns(['cost', 'revenue', 'profit', 'profitPerAcre', 'roi'])}
          rows={closed}
          rowKey={(v) => v.crop.id}
          file={`profit-and-loss-finished-${today}`}
          empty={t('noFinished')}
        />
      </Card>

      <Card title={t('expenses')} note={t('expensesNote')}>
        <DataTable columns={expenseColumns} rows={expenses} rowKey={(m) => m.id} file={`expenses-${today}`} limit={10} empty={t('noExpenses')} />
      </Card>

      <div className="two">
        <Card title={t('dealers')} note={t('h_dues')}>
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
              />
            </div>
          </Card>
        )}
      </div>
    </>
  );
}
