'use client';

/** A crop's entries, each written out in words with its units. */
import { bannedProduct, Fact, PARAMETERS, weightOf } from '@aquaflow/farm';
import { useState } from 'react';
import { decimals2, number } from '../lib/format';
import type { Key } from '../lib/i18n';
import { ChangeEntry, useMayChange } from './actions';
import { useFarmData } from './data';
import { useQuantity } from './domain';
import { Column, DataTable, Select } from './ui';
import { useView } from './view';

export const WATER_UNITS: Record<string, string> = {
  doMgL: 'mg/L',
  ph: '',
  tempC: '°C',
  salinityPpt: 'ppt',
  ammoniaMgL: 'mg/L',
  nitriteMgL: 'mg/L',
  alkalinityMgL: 'mg/L',
  transparencyCm: 'cm',
};
const FIRST = 30;

export function useDescribe() {
  const { t } = useView();
  const { data } = useFarmData();
  const quantity = useQuantity();
  const join = (parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' · ');

  return (r: Fact): string => {
    const d = r.data as Record<string, string | number | boolean | undefined>;
    const productId = d.productId as string | undefined;
    const product = productId ? data.nameOf('product', productId) : '';
    const name = bannedProduct(data.find('product', productId));
    const banned = name && t('bannedIs', { name });
    const stock = () => ({ product, ...quantity(productId!, d.quantity as number) });
    switch (r.type) {
      case 'feed':
        return join([
          t('d_feed', { meal: d.mealNo as number, kg: number((d.quantityG as number) / 1000) }),
          product || (d.brand as string | undefined),
        ]);
      case 'check_tray':
        return t('d_tray', { meal: d.mealNo as number, result: t(`tray_${d.result}` as Key) });
      case 'water': {
        const values = PARAMETERS.flatMap((p) => {
          if (d[p.key] === undefined) return [];
          // The unit follows the value here, so it is taken off the name.
          const name = t(`p_${p.key}`).replace(/\s*\([^)]*\)$/, '');
          return [`${name} ${d[p.key]} ${WATER_UNITS[p.key]}`.trim()];
        });
        const colour = d.colour ? t('d_colour', { colour: d.colour as string }) : undefined;
        return `${t(`ses_${d.session ?? 'other'}` as Key)}: ${join([...values, colour])}`;
      }
      case 'mortality':
        return join([t('d_mortality', { n: number(d.count as number) }), d.symptoms as string | undefined]);
      case 'sampling':
        return t('d_sampling', {
          n: number(d.count as number),
          g: number(d.totalWeightG as number),
          avg: decimals2(weightOf(r) ?? 0),
        });
      case 'harvest':
        return join([
          d.final === true && t('d_final'),
          t('d_harvest', { kg: number((d.weightG as number) / 1000), count: number(d.countPerKg as number) }),
          d.buyer ? t('d_buyer', { name: d.buyer as string }) : undefined,
        ]);
      case 'survival':
        return t('d_survival', { pct: number((d.survivalBp as number) / 100) });
      case 'delay':
        return d.reason as string;
      case 'treatment':
        return join([
          t('d_dose', stock()),
          banned,
          Number(d.withdrawalDays) > 0 && t('d_withdrawal', { n: d.withdrawalDays as number }),
          d.reason as string | undefined,
        ]);
      case 'issue':
        return join([t('d_issue', stock()), banned, d.note as string | undefined]);
      case 'receipt':
        return t('d_receipt', stock());
      case 'count':
        return join([t('d_count', stock()), !!d.reason && t(`cr_${d.reason}` as Key), d.note as string | undefined]);
      case 'lab':
        return join([
          `${t(`lt_${d.test}` as Key)}: ${d.result === 'clear' ? t('labClear') : `${t('labFound')}: ${d.found}`}`,
          d.lab as string | undefined,
          d.reportNo as string | undefined,
        ]);
      default:
        return product;
    }
  };
}

/** "Worker ··0003", or the person's name; empty when not known. */
export function useAuthor() {
  const { t } = useView();
  return (r: Fact): string => {
    const a = r.author;
    if (!a) return '';
    return a.name ?? `${a.role ? (t(`role_${a.role}` as Key) ?? a.role) : ''} ··${a.ref}`.trim();
  };
}

export function Entries({ cropId, file }: { cropId: string; file: string }) {
  const { t } = useView();
  const { data } = useFarmData();
  const describe = useDescribe();
  const author = useAuthor();
  const mayChange = useMayChange();
  const [type, setType] = useState('');
  // Newest first.
  const entries = [...data.records(cropId)].reverse();
  const types = [...new Set(entries.map((r) => r.type))];
  const typeName = (name: string) => t(`e_${name}` as Key);

  const columns: Column<Fact>[] = [
    { key: 'date', label: t('date'), render: (r) => r.localDate, csv: (r) => r.localDate },
    { key: 'type', label: t('type'), render: (r) => typeName(r.type), csv: (r) => typeName(r.type) },
    { key: 'details', label: t('details'), render: (r) => <span className="detail">{describe(r)}</span>, csv: describe },
    { key: 'by', label: t('enteredBy'), render: author, csv: author },
    ...(entries.some((r) => mayChange('record', r))
      ? [{ key: 'change', label: t('action'), fixed: true, render: (r: Fact) => <ChangeEntry record={r} about={`${typeName(r.type)} · ${r.localDate} · ${describe(r)}`} /> }]
      : []),
  ];

  return (
    <>
      <Select
        label={t('type')}
        value={type}
        onChange={setType}
        options={[
          ['', `${t('allTypes')} (${entries.length})`],
          ...types.map((name): [string, string] => [name, `${typeName(name)} (${entries.filter((r) => r.type === name).length})`]),
        ]}
      />
      <DataTable
        key={type}
        columns={columns}
        rows={entries.filter((r) => !type || r.type === type)}
        rowKey={(r) => r.id}
        file={file}
        limit={FIRST}
        empty={t('noEntries')}
      />
    </>
  );
}
