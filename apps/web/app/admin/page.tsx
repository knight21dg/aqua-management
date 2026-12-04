'use client';

/** Knight21's own page: every company, its plan, whether it is paused, and its packs. */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Card, PageHead } from '../../components/ui';
import { LanguageSwitch, useView } from '../../components/view';
import { change, packName, PackState, PLANS, typeName } from '../../lib/company';
import type { Key } from '../../lib/i18n';

interface Company {
  id: string;
  name: string;
  createdAt: string;
  businessTypes: string[];
  plan: string;
  suspended: boolean;
  people: number;
  packs: PackState[];
}

export default function Admin() {
  const { t } = useView();
  const router = useRouter();
  const [companies, setCompanies] = useState<Company[] | null>(null);
  const [problem, setProblem] = useState<Key | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/companies', { cache: 'no-store' });
      if (response.status === 401) return router.replace('/login');
      if (response.status === 403) return setProblem('notAdmin');
      if (!response.ok) throw new Error(String(response.status));
      setCompanies(((await response.json()) as { companies: Company[] }).companies);
    } catch {
      setProblem('errReach');
    }
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  /** Asks first: these change what a customer can do. */
  const act = async (question: string, path: string, body: object) => {
    if (!window.confirm(question)) return;
    setBusy(true);
    setProblem(null);
    const sent = await change(path, body);
    if (!sent.ok) setProblem(sent.reason === 'pack_unavailable' ? 'why_pack_unavailable' : 'errOther');
    await load();
    setBusy(false);
  };

  return (
    <main>
      <PageHead title={t('adminTitle')} note={t('adminNote')}>
        <LanguageSwitch />
        <Link href="/login">{t('signIn')}</Link>
      </PageHead>
      {problem && (
        <p className="warning-note" role="alert">
          {t(problem)}
        </p>
      )}
      {!companies && !problem && <p role="status">{t('loading')}</p>}
      {companies?.map((c) => {
        const base = `/api/admin/companies/${c.id}`;
        const types = c.businessTypes.map((b) => t(typeName(b))).join(', ');
        return (
          <Card key={c.id} title={c.name} note={`${types} · ${t('peopleCount', { n: c.people })} · ${c.createdAt.slice(0, 10)}`}>
            <div className="table-actions">
              <label className="field">
                <span>{t('plan')}</span>
                <select
                  value={c.plan}
                  disabled={busy}
                  onChange={(e) => {
                    const plan = e.target.value;
                    void act(`${c.name}: ${t(`plan_${plan}` as Key)}?`, base, { plan });
                  }}
                >
                  {PLANS.map((p) => (
                    <option key={p} value={p}>
                      {t(`plan_${p}` as Key)}
                    </option>
                  ))}
                </select>
              </label>
              <Badge tone={c.suspended ? 'critical' : 'good'}>{c.suspended ? t('paused') : t('activeCompany')}</Badge>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void act(`${c.name}: ${c.suspended ? t('resume') : t('pause')}?`, base, { suspended: !c.suspended })
                }
              >
                {c.suspended ? t('resume') : t('pause')}
              </button>
            </div>
            <ul className="plain">
              {c.packs
                .filter((p) => p.built && p.pack !== 'core')
                .map((p) => {
                  const set = (enabled: boolean, locked: boolean, label: string) =>
                    void act(`${c.name}, ${t(packName(p.pack))}: ${label}?`, `${base}/packs`, {
                      pack: p.pack,
                      enabled,
                      locked,
                    });
                  const toggle = p.on ? t('switchOff') : t('switchOn');
                  const lock = p.locked ? t('unlock') : t('lock');
                  return (
                    <li key={p.pack} className="table-actions">
                      <span>
                        {t(packName(p.pack))}{' '}
                        <Badge tone={p.on ? 'good' : 'none'}>{p.on ? t('packOn') : t('packOff')}</Badge>
                        {p.locked && <small>{t('lockedByUs')}</small>}
                      </span>
                      <button type="button" disabled={busy} onClick={() => set(!p.on, p.locked, toggle)}>
                        {toggle}
                      </button>
                      <button type="button" disabled={busy} onClick={() => set(p.on, !p.locked, lock)}>
                        {lock}
                      </button>
                    </li>
                  );
                })}
            </ul>
          </Card>
        );
      })}
    </main>
  );
}
