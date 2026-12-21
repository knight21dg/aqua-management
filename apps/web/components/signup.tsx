'use client';

import { FormEvent, useState } from 'react';
import { BUSINESS_TYPES, typeName } from '../lib/company';
import { AreaUnit, isFarming, pondCount, signupBody, SignupForm, signupProblem } from '../lib/signup';
import { useView } from './view';

/** A new person's first step: their company and, if they farm, the farm and its ponds. */
export function SignUp({ onDone }: { onDone: () => void }) {
  const { t, language } = useView();
  // One key for this form, so that trying again cannot create a second company.
  const [key] = useState(() => crypto.randomUUID());
  const [form, setForm] = useState<SignupForm>({
    company: '',
    types: ['shrimp_farm'],
    farm: '',
    species: 'vannamei',
    count: '',
    unit: 'acre',
    size: '',
    sizes: {},
  });
  const [error, setError] = useState<'checkForm' | 'errOther' | 'errReach' | NonNullable<ReturnType<typeof signupProblem>> | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (change: Partial<SignupForm>) => setForm((f) => ({ ...f, ...change }));
  const farming = isFarming(form.types);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const body = signupBody(form, language);
    if (!body) return setError(signupProblem(form) ?? 'checkForm');
    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ key, company: body }),
      });
      if (response.ok) return onDone();
      setError(response.status === 400 ? 'checkForm' : 'errOther');
    } catch {
      setError('errReach');
    }
    setBusy(false);
  }

  const text = (label: string, value: string, change: (v: string) => void, numeric = false, hint?: string) => (
    <label className="field">
      <span>{label}</span>
      <input inputMode={numeric ? 'decimal' : undefined} maxLength={100} placeholder={hint} value={value} onChange={(e) => change(e.target.value)} />
    </label>
  );

  return (
    <form onSubmit={submit} noValidate>
      {text(t('companyName'), form.company, (company) => set({ company }))}
      <fieldset className="work-types">
        <legend>{t('businessTypes')}</legend>
        {BUSINESS_TYPES.map((type) => (
          <label key={type}>
            <input
              type="checkbox"
              checked={form.types.includes(type)}
              onChange={(e) => set({ types: e.target.checked ? [...form.types, type] : form.types.filter((x) => x !== type) })}
            />
            {t(typeName(type))}
          </label>
        ))}
      </fieldset>
      {form.types.some((type) => type !== 'shrimp_farm') && <p className="note">{t('workSoon')}</p>}
      {farming && (
        <>
          {text(t('farmName'), form.farm, (farm) => set({ farm }))}
          {form.types.includes('shrimp_farm') && (
            <label className="field">
              <span>{t('species')}</span>
              <select value={form.species} onChange={(e) => set({ species: e.target.value })}>
                <option value="vannamei">{t('vannamei')}</option>
                <option value="black_tiger">{t('blackTiger')}</option>
              </select>
            </label>
          )}
          {text(t('pondCount'), form.count, (count) => set({ count }), true)}
          <label className="field">
            <span>{t('sizeUnit')}</span>
            <select value={form.unit} onChange={(e) => set({ unit: e.target.value as AreaUnit })}>
              <option value="acre">{t('acresShort')}</option>
              <option value="cent">{t('cents')}</option>
              <option value="m2">{t('squareMetres')}</option>
            </select>
          </label>
          {text(t('sizeOfEachPond'), form.size, (size) => set({ size }), true)}
          {pondCount(form) > 1 && (
            <details>
              <summary>{t('sizesDiffer')}</summary>
              {Array.from({ length: pondCount(form) }, (_, i) => (
                <div key={i}>
                  {text(t('pondNumber', { n: i + 1 }), form.sizes[i] ?? '', (v) => set({ sizes: { ...form.sizes, [i]: v } }), true, form.size)}
                </div>
              ))}
            </details>
          )}
        </>
      )}
      <p role="alert" className="error">
        {error && t(error)}
      </p>
      <button type="submit" className="primary" disabled={busy}>
        {farming ? t('createFarm') : t('createCompany')}
      </button>
    </form>
  );
}
