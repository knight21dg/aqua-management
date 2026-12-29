'use client';

import {
  attentionList,
  dealerDues,
  groupTotals,
  metricByKey,
  POND_STATES,
  PondRow,
  pondRows,
  PondState,
  PRIORITIES,
  Total,
} from '@aquaflow/farm';
import Link from 'next/link';
import { useState } from 'react';
import { useFarmData } from '../../components/data';
import { StartHere } from '../../components/start-here';
import { ActionCenter, FarmGlance, LinkCards, PhotoLinks } from '../../components/home-look';
import { NeedsYou } from '../../components/work';
import { WorkHome } from '../../components/work-home';
import {
  AttentionList,
  DuesStat,
  Figure,
  PondName,
  PondStatus,
  stateName,
  useMeasureName,
  useNames,
  useUnits,
} from '../../components/domain';
import { Badge, Column, DataTable, PageHead, Section, Select, Stat, Stats } from '../../components/ui';
import { useView } from '../../components/view';
import { bare, byUnit, decimals2, forCsv, number, rupees, rupeesExact } from '../../lib/format';
import type { Key } from '../../lib/i18n';
import { recordsHref } from '../../lib/records';
import { People, Welcome } from '../../components/people';

const SHOWN = ['days', 'abw', 'survival', 'fcr', 'costPerKg', 'profit'] as const;
/** More rows than this are folded, so that the figures stay in reach. */
const FIRST = 8;

export default function Home() {
  const { can } = useFarmData();
  return can('money.view') ? <Overview /> : <WorkHome />;
}

function Overview() {
  const { t } = useView();
  const { data, views, allViews, farmId, today } = useFarmData();
  const names = useNames();
  const { metricHead, head } = useUnits();
  const measureName = useMeasureName();
  const [all, setAll] = useState(false);
  const [search, setSearch] = useState('');
  const [state, setState] = useState<PondState | ''>('');

  const attention = attentionList(data, allViews, today, farmId);
  const running = groupTotals(views.filter((v) => !v.summary.closed));
  const finished = groupTotals(views.filter((v) => v.summary.closed));
  const dues = dealerDues(data);
  const ponds = pondRows(data, allViews, today, farmId);

  if (!data.ponds.length && !attention.length) {
    return (
      <>
        <PageHead title={t('navOverview')} />
        <p className="empty">{t('noPonds')}</p>
      </>
    );
  }

  /** A headline figure with what it leaves out. */
  const figure = (
    label: Key,
    help: Key,
    total: Total,
    format: (n: number) => string,
    from: Key,
    href: string,
    short = false,
  ) => (
    <Stat
      label={t(label)}
      help={t(help)}
      href={href}
      value={total.value === null ? '–' : format(total.value)}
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
  const shortNote = (n: number) => n > 0 && <p className="warning-note">{`${t('shortCrops', { n })}. ${t('incompleteNote')}`}</p>;
  const kg = (n: number) => byUnit('kg', n);

  const wanted = search.trim().toLocaleLowerCase();
  const matching = ponds.filter(
    (r) =>
      (!state || r.state === state) &&
      (!wanted || `${r.pond.name} ${r.farm?.name ?? ''}`.toLocaleLowerCase().includes(wanted)),
  );
  const present = POND_STATES.filter((s) => s === state || ponds.some((r) => r.state === s));

  const columns: Column<PondRow>[] = [
    {
      key: 'pond',
      label: t('pond'),
      render: (r) => <PondName pond={r.pond} href={r.latest ? `/crops/${r.latest.crop.id}` : undefined} />,
      csv: (r) => names.pond(r.pond),
    },
    {
      key: 'status',
      label: t('status'),
      render: (r) => <PondStatus state={r.state} />,
      csv: (r) => t(stateName(r.state)),
      sort: (r) => POND_STATES.indexOf(r.state),
    },
    ...SHOWN.map((key): Column<PondRow> => {
      const m = metricByKey(key);
      const value = (r: PondRow) => (r.current ? m.value(r.current) : null);
      return {
        key,
        label: metricHead(m, measureName(key, true)),
        align: 'right',
        render: (r) => (r.current ? <Figure metric={m} value={value(r)} view={r.current} /> : <span className="missing">–</span>),
        csv: (r) => forCsv(m.unit, value(r)),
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

  return (
    <>
      <Welcome />

      <PhotoLinks />
      <LinkCards />

      <StartHere />

      <ActionCenter />

      <NeedsYou />

      <People />

      <FarmGlance />

      <Section title={t('attention')} note={attention.length ? t('priorityNote') : undefined}>
        <div className="card">
          {attention.length === 0 ? (
            <p className="empty">{t('attentionNone')}</p>
          ) : (
            <>
              <p className="counts">
                {PRIORITIES.map((p) => (
                  <Badge key={p} tone={p === 'urgent' ? 'critical' : p === 'important' ? 'warning' : 'none'}>
                    {t(`pr_${p}`)}: <strong>{attention.filter((i) => i.priority === p).length}</strong>
                  </Badge>
                ))}
              </p>
              <AttentionList items={all ? attention : attention.slice(0, FIRST)} />
              {attention.length > FIRST && (
                <button type="button" className="link no-print" aria-expanded={all} onClick={() => setAll(!all)}>
                  {all ? t('showFewer') : t('showAll', { n: attention.length })}
                </button>
              )}
            </>
          )}
        </div>
      </Section>

      <Section title={t('secRunning')} note={running.crops ? t('runningNote') : undefined}>
        {running.crops === 0 ? (
          <p className="empty">{t('noRunning')}</p>
        ) : (
          <>
            <Stats>
              <Stat label={t('k_pondsRunning')} value={number(running.ponds)} help={t('h_pondsRunning', { total: ponds.length })} href="/ponds" />
              {figure('k_biomass', 'h_biomassAll', running.biomassKg, kg, 'fromPonds', recordsHref('growth'))}
              {figure('k_costRunning', 'h_costRunning', running.costPaise, rupees, 'fromPonds', '/money#expenses', running.cropsCostIncomplete > 0)}
              {figure('k_fcrRunning', 'h_fcrRunning', running.fcr, decimals2, 'fromPonds', recordsHref('feed'))}
              {figure('k_expected', 'h_expected', running.profitPaise, rupees, 'fromPonds', '/money#running', running.cropsCostIncomplete > 0)}
            </Stats>
            {shortNote(running.cropsCostIncomplete)}
          </>
        )}
      </Section>

      <Section title={t('secFinished')} note={finished.crops ? t('finishedNote') : undefined}>
        {finished.crops === 0 ? (
          <p className="empty">{t('noFinished')}</p>
        ) : (
          <>
            {/* Money first, then how well it was done. */}
            <Stats>
              {figure('k_profit', 'h_profit', finished.profitPaise, rupees, 'fromCrops', '/money#finished', finished.cropsCostIncomplete > 0)}
              {figure('k_revenue', 'h_revenue', finished.revenuePaise, rupees, 'fromCrops', '/money#sales')}
              {figure('k_cost', 'h_cost', finished.costPaise, rupees, 'fromCrops', '/money#expenses', finished.cropsCostIncomplete > 0)}
              {figure('k_costPerKg', 'h_costPerKgAll', finished.costPerKgPaise, (n) => `${rupeesExact(n)}/kg`, 'fromCrops', '/crops', finished.cropsCostIncomplete > 0)}
            </Stats>
            <Stats>
              <Stat label={t('k_cropsClosed')} value={number(finished.crops)} help={t('h_cropsClosed')} href="/crops" />
              {figure('k_fcr', 'h_fcrAll', finished.fcr, decimals2, 'fromCrops', '/crops')}
              {figure('k_perAcre', 'h_perAcreAll', finished.profitPerAcrePaise, rupees, 'fromCrops', '/crops', finished.cropsCostIncomplete > 0)}
            </Stats>
            {shortNote(finished.cropsCostIncomplete)}
          </>
        )}
      </Section>

      {/* Dealer accounts belong to the company, not to one farm. */}
      <Section title={t('secOwe')}>
        <Stats>
          <DuesStat />
        </Stats>
        <div className="card">
          <DataTable
            columns={dealerColumns}
            rows={dues.dealers}
            rowKey={(d) => d.dealer.id}
            file={`dealers-${today}`}
            empty={t('noDealers')}
            more={<Link href="/money">{t('openMoney')}</Link>}
          />
        </div>
      </Section>

      <Section title={t('secPonds')} note={`${t('pondsNote')}`}>
        <div className="card">
          <div className="filters table-filters">
            <label className="field">
              <span>{t('searchPond')}</span>
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
            </label>
            <Select
              label={t('status')}
              value={state}
              onChange={(v) => setState(v as PondState | '')}
              options={[
                ['', `${t('allStatuses')} (${ponds.length})`],
                ...present.map((s): [string, string] => [s, `${t(stateName(s))} (${ponds.filter((r) => r.state === s).length})`]),
              ]}
            />
          </div>
          <p className="note" role="status">
            {t('shownOf', { n: matching.length, total: ponds.length })}
          </p>
          <DataTable columns={columns} rows={matching} rowKey={(r) => r.pond.id} file={`ponds-${today}`} empty={t('noMatch')} />
        </div>
      </Section>
    </>
  );
}
