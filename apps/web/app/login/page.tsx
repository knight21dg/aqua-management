'use client';

import { Water } from '../../components/water';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { chooseDemo } from '../../components/data';
import { roleName } from '../../components/domain';
import { SignUp } from '../../components/signup';
import { LanguageSwitch, useView, ViewControls } from '../../components/view';
import type { Key } from '../../lib/i18n';
import { BRAND } from '../../lib/theme';

interface Company {
  tenantId: string;
  name: string;
}

interface Invitation {
  id: string;
  company: string;
  role: string;
}

/** The API's error codes, in the viewer's words. */
const ERRORS: Record<string, Key> = {
  OTP_INVALID: 'errCode',
  VALIDATION_FAILED: 'errMobile',
  OTP_TOO_MANY: 'errTooMany',
  FORBIDDEN: 'errAccess',
  UNREACHABLE: 'errReach',
};

export default function SignIn() {
  const { t } = useView();
  const router = useRouter();
  const [step, setStep] = useState<'mobile' | 'code' | 'company' | 'new'>('mobile');
  const [mobile, setMobile] = useState('');
  const [code, setCode] = useState('');
  const [companies, setCompanies] = useState<Company[]>([]);
  const [invites, setInvites] = useState<Invitation[]>([]);
  const [admin, setAdmin] = useState(false);
  const [error, setError] = useState<Key | null>(null);
  const [busy, setBusy] = useState(false);

  // Sent back here because this person's access was refused.
  useEffect(() => {
    if (window.location.search.includes('denied=1')) setError('errAccess');
    if (window.location.search.includes('paused=1')) setError('errPaused');
  }, []);

  async function post<T>(path: string, body: object): Promise<T | null> {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const reply = await response.json().catch(() => null);
      if (response.ok) return reply as T;
      setError(ERRORS[(reply as { code?: string } | null)?.code ?? ''] ?? 'errOther');
    } catch {
      setError('errReach');
    } finally {
      setBusy(false);
    }
    return null;
  }

  const open = () => {
    chooseDemo(false);
    router.push('/');
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (step === 'mobile') {
      if (await post('/api/auth/send', { mobile })) setStep('code');
      return;
    }
    const me = await post<{ chosen: boolean; companies: Company[]; invites: Invitation[]; admin: boolean }>('/api/auth/verify', { mobile, code });
    if (!me) return;
    // Knight21 staff choose between the admin page and a company of their own.
    if (me.chosen && !me.admin) return open();
    setAdmin(me.admin);
    setCompanies(me.companies);
    setInvites(me.invites);
    setStep(me.companies.length || me.invites.length || me.admin ? 'company' : 'new');
  }

  return (
    <main className="sign-in">
      <div className="sign-in-water">
        <Water shrimp />
      </div>
      <div className="sign-in-head">
        <img className="brand-logo" src="/brand/logo.png" width={640} height={183} alt={BRAND.name} />
        <LanguageSwitch />
      </div>
      <h1>{step === 'company' ? t('chooseCompany') : step === 'new' ? t('setUpCompany') : t('signIn')}</h1>

      {(step === 'mobile' || step === 'code') && (
        <form onSubmit={submit} noValidate>
          {step === 'mobile' ? (
            <label className="field">
              <span>{t('mobile')}</span>
              <input
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                maxLength={14}
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
              />
            </label>
          ) : (
            <label className="field">
              <span>{t('codeSent', { mobile })}</span>
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                aria-label={t('code')}
                placeholder={t('code')}
                autoFocus
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </label>
          )}
          <button type="submit" className="primary" disabled={busy}>
            {step === 'mobile' ? t('sendCode') : t('signIn')}
          </button>
          {step === 'code' && (
            <button
              type="button"
              className="link"
              onClick={() => {
                setStep('mobile');
                setCode('');
                setError(null);
              }}
            >
              {t('changeNumber')}
            </button>
          )}
        </form>
      )}

      {step === 'company' && (
        <ul className="companies">
          {invites.map((i) => (
            <li key={i.id}>
              <button
                type="button"
                className="primary"
                disabled={busy}
                onClick={async () => {
                  if (await post('/api/auth/invite', { inviteId: i.id })) open();
                }}
              >
                {t('joinAs', { company: i.company, role: roleName(t, i.role) })}
              </button>
            </li>
          ))}
          {companies.map((c) => (
            <li key={c.tenantId}>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  if (await post('/api/auth/company', { tenantId: c.tenantId })) open();
                }}
              >
                {c.name}
              </button>
            </li>
          ))}
        </ul>
      )}

      {step === 'new' && <SignUp onDone={open} />}
      {/* Invited, or Knight21 staff: setting up a company of one's own is still possible. */}
      {step === 'company' && !companies.length && (
        <button type="button" className="link" onClick={() => setStep('new')}>
          {t('setUpOwn')}
        </button>
      )}
      {admin && (
        <p>
          <Link href="/admin">{t('openAdmin')}</Link>
        </p>
      )}

      <p role="alert" className="error">
        {error && t(error)}
      </p>

      <button
        type="button"
        onClick={() => {
          chooseDemo(true);
          router.push('/');
        }}
      >
        {t('demo')}
      </button>
      <ViewControls />
    </main>
  );
}
