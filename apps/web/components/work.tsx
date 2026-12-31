'use client';

/** What waits for this person today, and the changes they make most often. */
import { dayTasks, stockTotals, toCheck, unpricedDeliveries, visitsOver, visitsToday } from '@aquaflow/farm';
import Link from 'next/link';
import type { Key } from '../lib/i18n';
import { AddDelivery, AddEntry, AddExpense, IssueStock, PayDealer } from './actions';
import { useFarmData } from './data';
import { Badge, Section, Tone } from './ui';
import { useView } from './view';

interface Waiting {
  key: Key;
  n: number;
  tone: Tone;
  href: string;
  open: Key;
}

export function useWork() {
  const { data, stock, farmId, today, userId } = useFarmData();
  const tasks = dayTasks(data, today, new Date()).filter((x) => !farmId || x.pond.farmId === farmId);
  const here = (farm: string | null | undefined) => !farmId || !farm || farm === farmId;
  return {
    tasks,
    checks: toCheck(tasks, userId),
    unpriced: unpricedDeliveries(data).filter((r) => here(r.farmId)),
    totals: stockTotals(data, stock, today, farmId),
  };
}

export function NeedsYou() {
  const { t } = useView();
  const { can, attention, data, today, userId, farmId } = useFarmData();
  const { tasks, checks, unpriced, totals } = useWork();
  const held = attention.filter((i) => i.kind === 'review').length;
  const open = tasks.filter((x) => x.state === 'due' || x.state === 'late');
  const late = tasks.filter((x) => x.state === 'late').length;

  const here = (v: { pondId: string }) => !farmId || data.find('pond', v.pondId)?.farmId === farmId;
  const visits = visitsToday(data, today, userId).filter(here).length;
  const over = data.visits.filter((v) => here(v) && visitsOver(v, today)).length;

  const waiting: (Waiting | false)[] = [
    (can('entry.correct') || can('money.edit')) && { key: 'n_held', n: held, tone: 'warning', href: '/review', open: 'navReview' },
    can('entry.correct') && { key: 'n_check', n: checks.length, tone: 'warning', href: '/today', open: 'navToday' },
    can('entry.create') && { key: 'n_late', n: late, tone: 'critical', href: '/today', open: 'navToday' },
    can('entry.create') && { key: 'n_due', n: open.length - late, tone: 'none', href: '/today', open: 'navToday' },
    can('entry.create') && { key: 'n_visits', n: visits, tone: 'warning', href: '/visits', open: 'navVisits' },
    can('visit.manage') && { key: 'n_visitsOver', n: over, tone: 'warning', href: '/visits', open: 'navVisits' },
    can('money.edit') && { key: 'n_unpriced', n: unpriced.length, tone: 'warning', href: '/stock', open: 'openStock' },
    can('stock.manage') && { key: 'n_short', n: totals.linesShort, tone: 'warning', href: '/stock', open: 'openStock' },
    can('stock.manage') && { key: 'n_low', n: totals.low, tone: 'warning', href: '/stock', open: 'openStock' },
    can('stock.manage') && { key: 'n_expiry', n: totals.expired + totals.expiringSoon, tone: 'warning', href: '/stock', open: 'openStock' },
  ];
  const shown = waiting.filter((w): w is Waiting => !!w && w.n > 0);

  return (
    <Section title={t('needsYou')}>
      <div className="card">
        {shown.length ? (
          <ul className="plain needs">
            {shown.map((w) => (
              <li key={w.key}>
                <Badge tone={w.tone}>{t(w.key, { n: w.n })}</Badge>
                <Link href={w.href}>{t(w.open)}</Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">{t('nothingWaits')}</p>
        )}
        <div className="buttons quick">
          <AddEntry type="feed" primary />
          <AddEntry type="water" />
          <AddDelivery />
          <IssueStock />
          <AddExpense />
          <PayDealer />
        </div>
      </div>
    </Section>
  );
}
