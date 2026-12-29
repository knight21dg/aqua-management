'use client';

import { accountBalance, accountSide, Party, PARTY_KINDS, PartyKind } from '@aquaflow/farm';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useFarmData } from '../../../components/data';
import { Contact } from '../../../components/domain';
import { AddParty, EditParty, HideParty } from '../../../components/parties';
import { Card, Column, DataTable, PageHead, Select } from '../../../components/ui';
import { useView } from '../../../components/view';
import { bare } from '../../../lib/format';

export default function PartiesPage() {
  const { t } = useView();
  const { data, today } = useFarmData();
  const [kind, setKind] = useState<'' | PartyKind>('');
  const [search, setSearch] = useState('');
  const [hidden, setHidden] = useState(false);

  const shared = useMemo(() => {
    const count = new Map<string, number>();
    for (const p of data.parties) if (p.mobile) count.set(p.mobile, (count.get(p.mobile) ?? 0) + 1);
    return (p: Party) => !!p.mobile && (count.get(p.mobile) ?? 0) > 1;
  }, [data.parties]);

  const needle = search.trim().toLowerCase();
  const rows = data.parties.filter(
    (p) =>
      (hidden || !p.hidden) &&
      (!kind || p.kind === kind) &&
      (!needle || [p.name, p.mobile, p.village].some((v) => v?.toLowerCase().includes(needle))),
  );
  // Dealers, suppliers and buyers keep a running account; the others show what was set when they were added.
  const balance = (p: Party) => {
    const paise = accountBalance(data, p) ?? p.openingBalancePaise;
    return accountSide(p.kind) === 'buyer' ? 0 - paise : paise;
  };

  const columns: Column<Party>[] = [
    {
      key: 'name',
      label: t('partyName'),
      render: (p) => (
        <>
          {p.name}
          {p.hidden && <small>{t('hiddenParty')}</small>}
          {shared(p) && <small>{t('sharedMobile')}</small>}
        </>
      ),
      csv: (p) => p.name,
    },
    { key: 'kind', label: t('partyKind'), render: (p) => t(`pt_${p.kind}`), csv: (p) => t(`pt_${p.kind}`) },
    {
      key: 'mobile',
      label: t('mobile'),
      render: (p) => (
        <>
          {p.mobile ?? ''}
          <Contact mobile={p.mobile} person={p.name} />
        </>
      ),
      csv: (p) => p.mobile ?? '',
    },
    { key: 'village', label: t('village'), render: (p) => p.village ?? '', csv: (p) => p.village ?? '' },
    { key: 'gstin', label: t('gstin'), render: (p) => p.gstin ?? '', csv: (p) => p.gstin ?? '' },
    {
      key: 'balance',
      label: t('partyBalance'),
      align: 'right',
      render: (p) => {
        const paise = balance(p);
        return (
          <>
            {bare('paise', Math.abs(paise))}
            {paise !== 0 && <small>{paise > 0 ? t('weOwe') : t('theyOwe')}</small>}
          </>
        );
      },
      csv: (p) => balance(p) / 100,
    },
    {
      key: 'actions',
      label: '',
      fixed: true,
      render: (p) => (
        <span className="row-actions">
          {accountSide(p.kind) && (
            <Link href={`/parties/${p.id}`} aria-label={`${t('stTitle')}: ${p.name}`}>
              {t('stTitle')}
            </Link>
          )}
          <EditParty party={p} />
          <HideParty party={p} />
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHead title={t('navParties')} note={t('partiesNote')}>
        <AddParty />
      </PageHead>
      <Card>
        <div className="filters">
          <Select
            label={t('partyKind')}
            value={kind}
            onChange={(v) => setKind(v as '' | PartyKind)}
            options={[['', t('allKinds')], ...PARTY_KINDS.map((k): [string, string] => [k, t(`pt_${k}`)])]}
          />
          <label className="field">
            <span>{t('searchParty')}</span>
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
          <label className="check">
            <input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} />
            <span>{t('showHiddenParties')}</span>
          </label>
        </div>
        <DataTable columns={columns} rows={rows} rowKey={(p) => p.id} file={`parties-${today}`} empty={t('noParties')} />
      </Card>
    </>
  );
}
