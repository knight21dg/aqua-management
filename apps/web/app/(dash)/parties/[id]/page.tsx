'use client';

/** The account of one buyer or dealer, to print, save as PDF or send on WhatsApp (MNY-04). */
import { contactLinks, num, partyStatement, StatementLine } from '@aquaflow/farm';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { useFarmData } from '../../../../components/data';
import { useQuantity } from '../../../../components/domain';
import { Card, Choice, Column, DataTable, PageHead, Stat, Stats, usePrintName } from '../../../../components/ui';
import { useView } from '../../../../components/view';
import { number, rupeesExact } from '../../../../lib/format';

type Period = 'all' | 'year' | 'month' | 'dates';
type Line = Pick<StatementLine, 'id' | 'date' | 'balancePaise'> & Partial<StatementLine>;

/** India's financial year begins on 1 April. */
const yearStart = (today: string) => `${Number(today.slice(0, 4)) - (today.slice(5) < '04-01' ? 1 : 0)}-04-01`;

export default function StatementPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useView();
  const { company, demo, data, today, can } = useFarmData();
  const quantity = useQuantity();
  const [period, setPeriod] = useState<Period>('all');
  const [typed, setTyped] = useState({ from: '', to: '' });

  const party = data.find('party', id);
  // Dates typed the wrong way round mean the same days.
  const [from, to] =
    period === 'year'
      ? [yearStart(today), today]
      : period === 'month'
        ? [`${today.slice(0, 8)}01`, today]
        : period === 'dates'
          ? typed.from && typed.to && typed.from > typed.to
            ? [typed.to, typed.from]
            : [typed.from, typed.to]
          : ['', ''];
  const statement = party && can('money.view') ? partyStatement(data, party, from, to) : null;
  const last = to || today;
  const file = party ? `statement-${party.name}-${last}` : '';
  usePrintName(file);

  if (!party || !statement) {
    return (
      <div className="center">
        <p>{t('notFound')}</p>
        <Link href="/parties">{t('navParties')}</Link>
      </div>
    );
  }

  const us = demo ? t('demoName') : company;
  const buyer = statement.side === 'buyer';
  const { closingPaise } = statement;
  // Said with both names, because the one who reads it may be either side.
  const [payer, payee] = buyer ? [party.name, us] : [us, party.name];
  const result = closingPaise > 0 ? t('stToPay', { payer, payee }) : closingPaise < 0 ? t('stAdvance', { payer, payee }) : t('stSettled');
  const left = rupeesExact(Math.abs(closingPaise));
  const billed = t(buyer ? 'stSales' : 'stPurchases');
  const balanceText = (paise: number) => (paise < 0 ? `${rupeesExact(-paise)} (${t('stAdvanceShort')})` : rupeesExact(paise));

  const message = [
    t('stMessage', { party: party.name, company: us }),
    from ? t('stFromTo', { from, to: last }) : t('stUpTo', { date: last }),
    '',
    `${t('stOpening')}: ${balanceText(statement.openingPaise)}`,
    `${billed}: ${rupeesExact(statement.billedPaise)}`,
    `${t('stPayments')}: ${rupeesExact(statement.paidPaise)}`,
    '',
    closingPaise ? `*${result}: ${left}*` : `*${result}*`,
  ].join('\n');
  const links = contactLinks(party.mobile, message);

  const kind = (l: Line) => (l.kind ? t(l.kind) : t('stOpening'));
  // Notes on a payment are the company's own and stay out of a paper that is handed over.
  const detail = (l: Line) => {
    const goods = l.goods;
    if (!goods || !l.entry) return '';
    if (l.kind === 'sale') {
      const less = num(l.entry, 'deductionsPaise');
      return [
        `${number(num(goods, 'weightG') / 1000)} kg`,
        `${t('countPerKg')}: ${number(num(goods, 'countPerKg'))}`,
        `${rupeesExact(num(l.entry, 'pricePerKgPaise'))}/kg`,
        less > 0 && t('stLess', { amount: rupeesExact(less) }),
      ]
        .filter(Boolean)
        .join(' · ');
    }
    const productId = goods.data.productId as string;
    const q = quantity(productId, num(goods, 'quantity'));
    return `${data.nameOf('product', productId)} · ${q.quantity} ${q.unit}`;
  };
  const amount = (paise: number | undefined) => (paise ? rupeesExact(paise) : '');
  const rupee = (paise: number | undefined) => (paise ? paise / 100 : null);
  // Every column is fixed: the balance only makes sense in the order of the dates.
  const columns: Column<Line>[] = [
    { key: 'date', fixed: true, label: t('date'), render: (l) => l.date, csv: (l) => l.date },
    {
      key: 'type',
      fixed: true,
      label: t('type'),
      render: (l) => (
        <span className="detail">
          {kind(l)}
          {detail(l) && <small>{detail(l)}</small>}
        </span>
      ),
      csv: kind,
    },
    { key: 'detail', csvOnly: true, label: t('stDetails'), render: detail, csv: detail },
    { key: 'bill', fixed: true, label: billed, align: 'right', render: (l) => amount(l.billPaise), csv: (l) => rupee(l.billPaise) },
    { key: 'paid', fixed: true, label: t('stPayments'), align: 'right', render: (l) => amount(l.paidPaise), csv: (l) => rupee(l.paidPaise) },
    { key: 'balance', fixed: true, label: t('stBalance'), align: 'right', render: (l) => balanceText(l.balancePaise), csv: (l) => l.balancePaise / 100 },
  ];
  const rows: Line[] = [{ id: 'opening', date: from, balancePaise: statement.openingPaise }, ...statement.lines];

  return (
    <div className="report">
      <p className="back no-print">
        <Link href="/parties">← {t('backTo', { page: t('navParties') })}</Link>
      </p>
      <PageHead title={`${t('stTitle')} · ${party.name}`} note={demo ? t('demoBadge') : company} />

      <div className="filters no-print">
        <Choice<Period>
          label={t('stPeriod')}
          value={period}
          onChange={setPeriod}
          options={[
            ['all', t('all')],
            ['year', t('stYear')],
            ['month', t('stMonth')],
            ['dates', t('stDates')],
          ]}
        />
        {period === 'dates' &&
          (['from', 'to'] as const).map((end) => (
            <label key={end} className="field">
              <span>{t(end === 'from' ? 'stFrom' : 'stTo')}</span>
              <input type="date" value={typed[end]} max={today} onChange={(e) => setTyped({ ...typed, [end]: e.target.value })} />
            </label>
          ))}
        <button type="button" className="primary" onClick={() => window.print()}>
          {t('print')}
        </button>
        {links && (
          <a className="button" href={links.whatsapp} target="_blank" rel="noopener noreferrer">
            {t('stSend')}
          </a>
        )}
      </div>
      <p className="note no-print">{t(links ? 'stSendNote' : 'stNoMobile')}</p>
      {statement.held > 0 && <p className="warning-note no-print">{t('stHeld', { n: statement.held })}</p>}
      {statement.unnamed > 0 && (
        <p className="warning-note no-print">
          {t('stUnnamed', { n: statement.unnamed, name: party.name })} <Link href="/money">{t('navMoney')}</Link>
        </p>
      )}

      <p>
        {from ? t('stFromTo', { from, to: last }) : t('stUpTo', { date: last })}
        {[party.village, party.mobile, party.gstin && `${t('gstin')}: ${party.gstin}`].filter(Boolean).map((x) => ` · ${x}`)}
      </p>

      <Stats>
        <Stat label={t('stOpening')} value={balanceText(statement.openingPaise)} />
        <Stat label={billed} value={rupeesExact(statement.billedPaise)} />
        <Stat label={t('stPayments')} value={rupeesExact(statement.paidPaise)} />
        <Stat label={result} value={left} />
      </Stats>

      <Card title={t('stEntries')} note={buyer ? undefined : t('stCreditOnly')}>
        <DataTable columns={columns} rows={rows} rowKey={(l) => l.id} file={file} />
        {statement.lines.length === 0 && <p className="empty">{t('stNone')}</p>}
      </Card>

      <p className="note">{t('stMade', { date: today, company: us })}</p>
    </div>
  );
}
