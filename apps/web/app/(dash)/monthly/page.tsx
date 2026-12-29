'use client';

/** The monthly report: what each pond was fed, lost and gave. Every figure opens its entries. */
import { addMonths, MonthRow, monthReport } from '@aquaflow/farm';
import Link from 'next/link';
import { useState } from 'react';
import { useFarmData } from '../../../components/data';
import { PondName, useNames } from '../../../components/domain';
import { Card, Column, DataTable, PageHead, Stat, Stats } from '../../../components/ui';
import { useView } from '../../../components/view';
import { number } from '../../../lib/format';
import type { Key } from '../../../lib/i18n';
import { Register, recordsHref } from '../../../lib/records';

export default function MonthlyPage() {
  const { t, language } = useView();
  const { data, farmId, today } = useFarmData();
  const names = useNames();
  const now = today.slice(0, 7);
  const [month, setMonth] = useState(now);
  const { rows, total } = monthReport(data, month, farmId);
  const name = new Date(`${month}-01T00:00:00Z`).toLocaleDateString(`${language}-IN`, { month: 'long', year: 'numeric', timeZone: 'UTC' });

  const figure = (key: string, label: Key, show: Register, value: (r: MonthRow) => number | null): Column<MonthRow> => ({
    key,
    label: t(label),
    align: 'right',
    render: (r) => {
      const v = value(r);
      return v === null ? '–' : <Link href={recordsHref(show, { pond: r.pond.id, month })}>{number(v)}</Link>;
    },
    csv: value,
  });
  const columns: Column<MonthRow>[] = [
    { key: 'pond', label: t('pond'), render: (r) => <PondName pond={r.pond} />, csv: (r) => names.pond(r.pond) },
    figure('feed', 'mrFeed', 'feed', (r) => r.feedG / 1000),
    figure('deaths', 'mrDeaths', 'deaths', (r) => r.deaths),
    figure('water', 'mrWater', 'water', (r) => r.waterReadings),
    figure('harvest', 'mrHarvest', 'harvest', (r) => r.harvestedG / 1000),
    figure('weight', 'mrWeight', 'growth', (r) => r.weightG),
  ];

  return (
    <>
      <PageHead title={`${t('navMonthly')} · ${name}`} note={t('monthlyNote')}>
        <div className="buttons no-print">
          <button type="button" onClick={() => setMonth(addMonths(month, -1))}>
            ‹ {t('monthBefore')}
          </button>
          <button type="button" disabled={month >= now} onClick={() => setMonth(addMonths(month, 1))}>
            {t('monthAfter')} ›
          </button>
          <button type="button" onClick={() => window.print()}>
            {t('print')}
          </button>
        </div>
      </PageHead>
      {rows.length > 0 && (
        <Stats>
          <Stat label={t('mrFeed')} value={number(total.feedG / 1000)} href={recordsHref('feed', { month })} />
          <Stat label={t('mrDeaths')} value={number(total.deaths)} href={recordsHref('deaths', { month })} />
          <Stat label={t('mrWater')} value={number(total.waterReadings)} href={recordsHref('water', { month })} />
          <Stat label={t('mrHarvest')} value={number(total.harvestedG / 1000)} href={recordsHref('harvest', { month })} />
        </Stats>
      )}
      <Card>
        <DataTable columns={columns} rows={rows} rowKey={(r) => r.pond.id} file={`monthly-report-${month}`} empty={t('noEntries')} />
      </Card>
    </>
  );
}
