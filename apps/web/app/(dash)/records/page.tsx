'use client';

/** The history behind a figure: every entry of one kind, or the ponds in one state. The address says which. */
import { attentionList, bannedProduct, checkValue, limitsOf, PARAMETERS, ParameterKey, pondRows } from '@aquaflow/farm';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { ChangeEntry, useMayChange } from '../../../components/actions';
import { useFarmData } from '../../../components/data';
import { AttentionList, PondName, PondStatus, useNames } from '../../../components/domain';
import { useAuthor, useDescribe, WATER_UNITS } from '../../../components/entries';
import { Badge, Card, Column, DataTable, PageHead, Select } from '../../../components/ui';
import { useView } from '../../../components/view';
import { number } from '../../../lib/format';
import type { Key } from '../../../lib/i18n';
import { Entry, isParameter, isRegister, POND_STATES, PondsIn, productRows, Register, REGISTERS, recordsHref, registerRows, rowsBy } from '../../../lib/records';

export default function RecordsPage() {
  return (
    <Suspense>
      <Records />
    </Suspense>
  );
}

function Records() {
  const query = useSearchParams();
  const show = query.get('show');
  const product = query.get('product');
  if (product) return <ProductHistory productId={product} farmId={query.get('farm') ?? ''} />;
  const by = query.get('by');
  if (by) return <PersonHistory userId={by} />;
  if (show && show in POND_STATES) return <PondsInState show={show as PondsIn} />;
  const read = query.get('read');
  const register = isRegister(show) ? show : 'water';
  const month = query.get('month') ?? '';
  return <RegisterHistory show={register} month={/^\d{4}-\d{2}$/.test(month) ? month : ''} pond={query.get('pond') ?? ''} read={register === 'water' && isParameter(read) ? read : undefined} />;
}

function EntryTable({ rows, file, read }: { rows: Entry[]; file: string; read?: ParameterKey }) {
  const { t } = useView();
  const { data } = useFarmData();
  const names = useNames();
  const describe = useDescribe();
  const author = useAuthor();
  const mayChange = useMayChange();

  const typeName = (e: Entry) => t(`e_${e.record.type}` as Key);
  const details = (e: Entry) => (read ? `${number(e.record.data[read] as number)} ${WATER_UNITS[read]}`.trim() : describe(e.record));
  /** Readings outside the farm's limits, as the limits are today. */
  const outside = (e: Entry) =>
    e.record.type !== 'water' || !e.pond
      ? []
      : PARAMETERS.flatMap((p) => {
          const value = e.record.data[p.key];
          if ((read && p.key !== read) || typeof value !== 'number') return [];
          const found = checkValue(p.key, value, limitsOf(data, e.pond!.farmId));
          const words = found && t(found.breach === 'low' ? 'below' : 'above', { value: number(value), limit: number(found.limit) });
          return words ? [`${t(`p_${p.key}`)}: ${words}`] : [];
        });

  const water = rows.some((e) => e.record.type === 'water');
  const columns: Column<Entry>[] = [
    { key: 'date', label: t('date'), render: (e) => e.record.localDate, csv: (e) => e.record.localDate },
    ...(rows.some((e) => e.pond)
      ? [
          {
            key: 'pond',
            label: t('pond'),
            render: (e: Entry) => (e.pond ? <PondName pond={e.pond} href={`/crops/${e.record.cropId}`} /> : '–'),
            csv: (e: Entry) => (e.pond ? names.pond(e.pond) : ''),
          },
        ]
      : []),
    ...(new Set(rows.map((e) => e.record.type)).size > 1 ? [{ key: 'type', label: t('type'), render: typeName, csv: typeName }] : []),
    { key: 'details', label: t(read ? `p_${read}` : 'details'), render: (e) => <span className="detail">{details(e)}</span>, csv: details },
    ...(water
      ? [
          {
            key: 'limits',
            label: t('status'),
            render: (e: Entry) => {
              const found = outside(e);
              return found.length ? <Badge tone="critical">{found.join(' · ')}</Badge> : <Badge tone="good">{t('withinLimits')}</Badge>;
            },
            csv: (e: Entry) => outside(e).join(' · ') || t('withinLimits'),
          },
        ]
      : []),
    { key: 'by', label: t('enteredBy'), render: (e) => author(e.record), csv: (e) => author(e.record) },
    ...(rows.some((e) => mayChange('record', e.record))
      ? [
          {
            key: 'change',
            label: t('action'),
            fixed: true,
            render: (e: Entry) => (
              <ChangeEntry record={e.record} about={[e.pond?.name, typeName(e), e.record.localDate, describe(e.record)].filter(Boolean).join(' · ')} />
            ),
          },
        ]
      : []),
  ];
  return <DataTable columns={columns} rows={rows} rowKey={(e) => e.record.id} file={file} limit={50} empty={t('noEntries')} />;
}

function RegisterHistory({ show, pond, month, read }: { show: Register; pond: string; month: string; read?: ParameterKey }) {
  const { t } = useView();
  const { data, farmId, today } = useFarmData();
  const names = useNames();
  const router = useRouter();
  const go = (to: { show?: Register; pond?: string; read?: string }) => {
    const next = { show, pond, read, ...to };
    router.replace(recordsHref(next.show, { pond: next.pond, month, read: next.show === 'water' && isParameter(next.read ?? null) ? (next.read as ParameterKey) : undefined }));
  };
  const ponds = data.ponds.filter((p) => !farmId || p.farmId === farmId || p.id === pond);
  // A link to one pond works whichever farm is chosen.
  const rows = registerRows(data, show, { farmId: pond ? '' : farmId, pondId: pond, month, read });
  return (
    <>
      <PageHead title={t(REGISTERS[show].title)} note={month ? t('onlyMonth', { month }) : t('recordsNote')}>
        {month && <Link href={recordsHref(show, { pond, read })}>{t('allDates')}</Link>}
      </PageHead>
      <div className="chips no-print" role="group" aria-label={t('navRecords')}>
        {(Object.keys(REGISTERS) as Register[]).map((name) => (
          <Link key={name} href={recordsHref(name, { pond, month })} aria-current={name === show ? 'page' : undefined}>
            {t(REGISTERS[name].title)}
          </Link>
        ))}
      </div>
      <Card>
        <div className="filters">
          <Select
            label={t('pond')}
            value={pond}
            onChange={(id) => go({ pond: id })}
            options={[['', t('allPonds')], ...ponds.map((p): [string, string] => [p.id, names.pond(p)])]}
          />
          {show === 'water' && (
            <Select
              label={t('measure')}
              value={read ?? ''}
              onChange={(key) => go({ read: key })}
              options={[['', t('allReadings')], ...PARAMETERS.map((p): [string, string] => [p.key, t(`p_${p.key}`)])]}
            />
          )}
        </div>
        <EntryTable key={`${show}/${pond}/${month}/${read}`} rows={rows} read={read} file={`${show}-${month || today}`} />
      </Card>
    </>
  );
}

/** What came in, was counted and was used of one product. */
function ProductHistory({ productId, farmId }: { productId: string; farmId: string }) {
  const { t } = useView();
  const { data, today } = useFarmData();
  const product = data.find('product', productId);
  const farm = data.find('farm', farmId);
  return (
    <>
      <PageHead title={product?.name ?? t('product')} note={[farm?.name, t('productHistory')].filter(Boolean).join(' · ')}>
        {bannedProduct(product) && <Badge tone="critical">{t('bannedIs', { name: bannedProduct(product)! })}</Badge>}
      </PageHead>
      <Card>
        <EntryTable rows={productRows(data, productId, farmId)} file={`product-${today}`} />
      </Card>
    </>
  );
}

/** Everything one person entered. */
function PersonHistory({ userId }: { userId: string }) {
  const { t } = useView();
  const { data, today } = useFarmData();
  const author = useAuthor();
  const rows = rowsBy(data, userId);
  return (
    <>
      <PageHead title={(rows[0] && author(rows[0].record)) || t('person')} note={t('personHistory')} />
      <Card>
        <EntryTable rows={rows} file={`person-${today}`} />
      </Card>
    </>
  );
}

/** The running ponds in one state, with what is wrong in each. */
function PondsInState({ show }: { show: PondsIn }) {
  const { t } = useView();
  const { data, allViews, farmId, today } = useFarmData();
  const { title, states } = POND_STATES[show];
  const rows = pondRows(data, allViews, today, farmId).filter((r) => states.includes(r.state));
  const items = attentionList(data, allViews, today);
  return (
    <>
      <PageHead title={t(title)} note={today} />
      {rows.length === 0 && <p className="empty">{t('noPondHere')}</p>}
      {rows.map((r) => {
        const crop = r.current!.crop;
        const mine = items.filter((i) => i.cropId === crop.id && ['water', 'deaths', 'residue', 'noEntry'].includes(i.kind));
        return (
          <section className="card" key={r.pond.id}>
            <div className="pond-line">
              <PondName pond={r.pond} href={`/crops/${crop.id}`} />
              <PondStatus state={r.state} />
              <Link href={recordsHref('water', { pond: r.pond.id })}>{t('pastReadings')}</Link>
            </div>
            {mine.length > 0 && <AttentionList items={mine} here />}
          </section>
        );
      })}
    </>
  );
}
