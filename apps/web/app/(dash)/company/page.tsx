'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Sent, useFarmData } from '../../../components/data';
import { ActionButton } from '../../../components/forms';
import { Badge, Card, PageHead } from '../../../components/ui';
import { useView } from '../../../components/view';
import { asksFor, BUSINESS_TYPES, change, packName, PackState, typeName } from '../../../lib/company';
import type { Key } from '../../../lib/i18n';

interface Company {
  businessTypes: string[];
  plan: string;
  packs: PackState[];
  branches: { id: string; name: string }[];
}

const SAMPLE: Company = {
  businessTypes: ['shrimp_farm'],
  plan: 'free',
  packs: [
    { pack: 'core', on: true, locked: true, built: true },
    { pack: 'network', on: true, locked: false, built: true },
    { pack: 'farm_shrimp', on: true, locked: false, built: true },
  ],
  branches: [{ id: 'main', name: 'Main' }],
};

export default function CompanyPage() {
  const { t } = useView();
  const { demo, can, reload, company: name } = useFarmData();
  const router = useRouter();
  const [company, setCompany] = useState<Company | null>(null);
  const [failed, setFailed] = useState(false);
  const owner = can('company.manage');

  const load = useCallback(async () => {
    if (demo) return setCompany(SAMPLE);
    try {
      const response = await fetch('/api/company', { cache: 'no-store' });
      if (response.status === 401) return router.replace('/login');
      if (!response.ok) throw new Error(String(response.status));
      setCompany((await response.json()) as Company);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [demo, router]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = (path: string, body: object, method?: 'POST' | 'PUT') => async (): Promise<Sent> => {
    if (demo) return { ok: false, reason: 'demo' };
    const sent = await change(path, body, method);
    if (sent.ok) {
      await load();
      // The menu follows the packs.
      reload();
    }
    return sent;
  };

  // A pack that is not built is listed only when the company's work asks for it.
  const packs = company?.packs.filter((p) => p.built || asksFor(company.businessTypes, p.pack)) ?? [];

  return (
    <>
      <PageHead title={t('navCompany')} note={demo ? t('companyDemo') : t('companyNote')} />
      {failed && (
        <p className="warning-note" role="alert">
          {t('errReach')}{' '}
          <button type="button" className="link" onClick={() => void load()}>
            {t('retry')}
          </button>
        </p>
      )}
      {!company && !failed && <p role="status">{t('loading')}</p>}
      {company && (
        <>
          <Card title={t('companyName')}>
            <p>
              <strong>{demo ? t('demoBadge') : name}</strong>
            </p>
            {owner && (
              <ActionButton
                label={t('renameCompany')}
                fields={[{ name: 'name', label: t('companyName'), kind: 'text', max: 100, value: name }]}
                build={(v) => save('/api/company/name', { name: v.name })}
              />
            )}
          </Card>
          <Card title={t('businessTypes')} note={t('businessTypesNote')}>
            <ul className="plain">
              {BUSINESS_TYPES.filter((type) => owner || company.businessTypes.includes(type)).map((type) => {
                const has = company.businessTypes.includes(type);
                const next = has ? company.businessTypes.filter((x) => x !== type) : [...company.businessTypes, type];
                return (
                  <li key={type} className="table-actions">
                    <span>
                      {t(typeName(type))} {has && <Badge tone="good">{t('chosen')}</Badge>}
                    </span>
                    {/* A company keeps at least one kind of business. */}
                    {owner && next.length > 0 && (
                      <ActionButton
                        label={has ? t('remove') : t('add')}
                        title={t(typeName(type))}
                        note={has ? t('dropTypeNote') : t('addTypeNote')}
                        submit={has ? t('remove') : t('add')}
                        build={() => save('/api/company/business-types', { businessTypes: next }, 'PUT')}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
          <Card title={t('packs')} note={t('packsNote')}>
            <ul className="plain">
              {packs.map((p) => (
                <li key={p.pack} className="table-actions">
                  <span>
                    {t(packName(p.pack))}{' '}
                    {p.built ? (
                      <Badge tone={p.on ? 'good' : 'none'}>{p.on ? t('packOn') : t('packOff')}</Badge>
                    ) : (
                      <Badge tone="warning">{t('comingSoon')}</Badge>
                    )}
                    {p.pack === 'core' ? <small>{t('coreNote')}</small> : p.locked && <small>{t('why_pack_locked')}</small>}
                  </span>
                  {owner && p.built && !p.locked && (
                    <ActionButton
                      label={p.on ? t('switchOff') : t('switchOn')}
                      title={t(packName(p.pack))}
                      note={p.on ? t('switchOffNote') : undefined}
                      submit={p.on ? t('switchOff') : t('switchOn')}
                      build={() => save('/api/company/packs', { pack: p.pack, enabled: !p.on })}
                    />
                  )}
                </li>
              ))}
            </ul>
          </Card>
          <Card title={t('branches')}>
            {company.branches.length ? (
              <ul className="plain">
                {company.branches.map((b) => (
                  <li key={b.id}>{b.name}</li>
                ))}
              </ul>
            ) : (
              <p className="empty">{t('noBranches')}</p>
            )}
            {owner && (
              <ActionButton
                label={t('addBranch')}
                fields={[{ name: 'name', label: t('branchName'), kind: 'text', max: 100 }]}
                build={({ name }) => save('/api/company/branches', { name })}
              />
            )}
          </Card>
          {can('staff.manage') && (
            <p>
              <Link href="/team">{t('peopleOnTeam')}</Link>
            </p>
          )}
          <p className="note">{t('yourPlan', { plan: t(`plan_${company.plan}` as Key) })}</p>
        </>
      )}
    </>
  );
}
