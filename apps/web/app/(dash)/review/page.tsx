'use client';

import { Fact, Money } from '@aquaflow/farm';
import { Decide } from '../../../components/actions';
import { useFarmData } from '../../../components/data';
import { useAuthor, useDescribe } from '../../../components/entries';
import { PageHead } from '../../../components/ui';
import { useView } from '../../../components/view';
import { rupees, rupeesExact } from '../../../lib/format';
import type { Key } from '../../../lib/i18n';

export default function Review() {
  const { t } = useView();
  const { data, farmId, can } = useFarmData();
  const describe = useDescribe();
  const author = useAuthor();

  /** The farm and the place of a held row, found through its crop, store or record. */
  const place = (row: Fact | Money) => {
    const record = data.find('record', (row as Money).recordId);
    const pond = data.find('pond', data.find('crop', row.cropId ?? record?.cropId)?.pondId);
    const farm = pond?.farmId ?? row.farmId ?? record?.farmId ?? null;
    const where = pond
      ? `${pond.name} · ${data.nameOf('farm', pond.farmId)}`
      : farm
        ? t('farmStore', { farm: data.nameOf('farm', farm) })
        : t('wholeCompany');
    return { farm, where };
  };

  const moneyText = (m: Money) => {
    const d = m.data as Record<string, number | string | undefined>;
    const dealer = d.dealerId ? data.nameOf('dealer', d.dealerId as string) : '';
    if (m.type === 'expense') return `${t(`c_${d.category}` as Key)}: ${rupees(d.amountPaise as number)}`;
    if (m.type === 'buyer_payment') return `${data.find('party', d.buyerId as string)?.name ?? '?'}: ${rupees(d.amountPaise as number)}`;
    if (m.type === 'dealer_payment') return `${dealer}: ${rupees(d.amountPaise as number)}`;
    if (m.type === 'purchase') return [rupees(d.totalPaise as number), t(`pay_${d.payment}` as Key), dealer].filter(Boolean).join(' · ');
    return `${rupeesExact(d.pricePerKgPaise as number)}/kg`;
  };

  // A price held with its harvest or delivery is the same entry.
  const heldIds = new Set(data.heldRecords.map((r) => r.id));
  const priceOf = (r: Fact) => data.heldMoney.find((m) => m.recordId === r.id);
  const rows = [
    ...data.heldRecords.map((row) => {
      const price = priceOf(row);
      const what = [describe(row), price && moneyText(price)].filter(Boolean).join(' · ');
      return { entry: 'record' as const, row: row as Fact, what, ...place(row) };
    }),
    ...data.heldMoney
      .filter((m) => !m.recordId || !heldIds.has(m.recordId))
      .map((row) => ({ entry: 'money' as const, row: row as Fact, what: moneyText(row), ...place(row) })),
  ].filter((h) => !farmId || h.farm === null || h.farm === farmId);

  return (
    <>
      <PageHead title={t('navReview')} note={t('reviewNote')} />
      <div className="card">
        {rows.length === 0 ? (
          <p className="empty">{t('nothingHeld')}</p>
        ) : (
          <ol className="tasks">
            {rows.map(({ entry, row, what, where }) => {
              const type = (t(`e_${row.type}` as Key) as string | undefined) ?? t('e_other');
              const reason = row.reviewReason ? (t(`r_${row.reviewReason}` as Key) as string | undefined) : undefined;
              return (
                <li key={row.id}>
                  <span className="time">{row.localDate}</span>
                  <span className="what">
                    <strong>
                      {type} · {where}
                    </strong>
                    <small>{[what, author(row)].filter(Boolean).join(' · ')}</small>
                    {reason && <small className="short-cost">{reason}</small>}
                  </span>
                  <span />
                  <span className="buttons">
                    <Decide entry={entry} row={row} about={`${type} · ${where} · ${row.localDate}: ${what}`} />
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </div>
      {!can('money.view') && <p className="note">{t('moneyHeldElsewhere')}</p>}
    </>
  );
}
