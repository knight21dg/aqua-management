'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import type { Fact } from '@aquaflow/farm';
import { useDescribe } from '../../../components/entries';
import { rupees } from '../../../lib/format';
import { useFarmData } from '../../../components/data';
import { Card, Column, DataTable, PageHead } from '../../../components/ui';
import { useView } from '../../../components/view';
import type { Key } from '../../../lib/i18n';

interface Entry {
  at: string;
  by: string;
  name: string | null;
  action: string;
  detail: unknown;
}

/** Words an id stands for, or the plain values of a change. Ids mean nothing to a reader. */
function useAbout() {
  const { t } = useView();
  const { data } = useFarmData();
  const describe = useDescribe();
  /** What an entry says: its amount, or its readings in words. */
  const says = (entry?: { type: string; data?: unknown }) => {
    if (!entry?.data) return '';
    const paise = (entry.data as Record<string, unknown>).amountPaise;
    return typeof paise === 'number' ? rupees(paise) : describe(entry as Fact);
  };
  return (detail: unknown): string => {
    const outer = (detail ?? {}) as Record<string, unknown>;
    const row = (typeof outer.data === 'object' && outer.data ? outer.data : outer) as Record<string, unknown>;
    const named: string[] = [];
    // A removal names only the entry; what it was is still known.
    const entry = data.find('record', row.id as string) ?? data.find('money', row.id as string);
    const crop = data.find('crop', (row.cropId ?? entry?.cropId) as string);
    const visit = data.find('visit', row.id as string);
    const pond = data.find('pond', (row.pondId ?? crop?.pondId ?? visit?.pondId ?? row.id) as string);
    const farm = data.find('farm', (row.farmId ?? row.id) as string);
    const other = data.find('product', row.id as string) ?? data.find('dealer', (row.dealerId ?? row.id) as string);
    const party = data.find('party', ((row.data as Record<string, unknown> | undefined)?.buyerId ?? row.buyerId) as string);
    for (const found of [pond, farm, other, party]) if (found) named.push(found.name);
    const visitText = row.found ?? visit?.reason;
    if (typeof visitText === 'string') named.push(visitText);
    const kind = (row.type ?? entry?.type) as string | undefined;
    const kindName = kind && (t(`e_${kind}` as Key) as string | undefined);
    if (kindName) named.push(kindName);
    for (const key of ['name', 'mobile', 'role', ...(kindName ? [] : ['type']), 'pack']) {
      const value = row[key];
      if (typeof value === 'string' && !named.includes(value)) named.push(value);
    }
    if (typeof row.category === 'string') named.push(t(`c_${row.category}` as Key));
    if (typeof row.amountPaise === 'number') named.push(rupees(row.amountPaise));
    const now = says(row.data ? (row as { type: string; data: unknown }) : entry);
    const before = says(data.find('record', row.supersedesId as string) ?? data.find('money', row.supersedesId as string));
    if (now) named.push(before ? `${before} → ${now}` : now);
    return named.join(' · ') || '–';
  };
}

export default function HistoryPage() {
  const { t } = useView();
  const { demo } = useFarmData();
  const router = useRouter();
  const about = useAbout();
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    if (demo) return setEntries([]);
    try {
      const response = await fetch('/api/audit', { cache: 'no-store' });
      if (response.status === 401) return router.replace('/login');
      if (!response.ok) throw new Error(String(response.status));
      setEntries(((await response.json()) as { entries: Entry[] }).entries);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [demo, router]);

  useEffect(() => {
    void load();
  }, [load]);

  const bodyOf = (e: Entry) => (e.detail as { data?: { id?: string; supersedesId?: string } } | null)?.data;
  /** Removing a shared cost names only the bill; what it was is in the entry that added it. */
  const told = (e: Entry) =>
    about((e.action === 'money.unsplit' && entries?.find((x) => x.action === 'money.split' && bodyOf(x)?.id === bodyOf(e)?.id)?.detail) || e.detail);
  const corrects = (e: Entry) => !!bodyOf(e)?.supersedesId;
  const what = (e: Entry) => (corrects(e) ? t('act_corrected') : word(e.action));
  const word = (action: string) => (t(`act_${action.replace(/[.-]/g, '_')}` as Key) as string | undefined) ?? action;
  const when = (at: string) => new Date(at).toLocaleString();
  const columns: Column<Entry>[] = [
    { key: 'at', label: t('when'), render: (e) => when(e.at), csv: (e) => e.at },
    { key: 'by', label: t('person'), render: (e) => e.name ?? e.by, csv: (e) => e.name ?? e.by },
    { key: 'action', label: t('whatDone'), render: what, csv: what },
    { key: 'about', label: t('about'), render: told, csv: told },
  ];

  return (
    <>
      <PageHead title={t('navHistory')} note={t('historyNote')} />
      {failed && (
        <p className="warning-note" role="alert">
          {t('errReach')}{' '}
          <button type="button" className="link" onClick={() => void load()}>
            {t('retry')}
          </button>
        </p>
      )}
      {!entries && !failed && <p role="status">{t('loading')}</p>}
      {entries && (
        <Card>
          <DataTable columns={columns} rows={entries} rowKey={(e) => `${e.at}${e.action}${JSON.stringify(e.detail)}`} file="history" empty={t('noHistory')} />
        </Card>
      )}
    </>
  );
}
