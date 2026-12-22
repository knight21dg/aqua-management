'use client';

import { useView } from '../components/view';

/** Shown instead of a blank screen when a page fails. The details stay in the browser console. */
export default function PageError({ reset }: { error: Error; reset: () => void }) {
  const { t } = useView();
  return (
    <main className="sign-in">
      <p role="alert">{t('pageBroke')}</p>
      <button type="button" className="primary" onClick={reset}>
        {t('retry')}
      </button>
    </main>
  );
}
