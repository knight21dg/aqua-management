'use client';

import Link from 'next/link';
import { useView } from '../components/view';

export default function NotFound() {
  const { t } = useView();
  return (
    <main className="sign-in">
      <p>{t('pageMissing')}</p>
      <Link href="/">{t('goHome')}</Link>
    </main>
  );
}
