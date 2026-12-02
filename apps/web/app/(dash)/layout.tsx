'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ReactNode, useState } from 'react';
import { chooseDemo, DataProvider, useFarmData } from '../../components/data';
import { useView, ViewControls } from '../../components/view';
import type { Key } from '../../lib/i18n';
import { BRAND } from '../../lib/theme';

const PAGES: [string, Key][] = [
  ['/', 'navOverview'],
  ['/ponds', 'navPonds'],
  ['/crops', 'navCrops'],
  ['/farms', 'navFarms'],
  ['/money', 'navMoney'],
  ['/stock', 'navStock'],
];

function Frame({ children }: { children: ReactNode }) {
  const { t } = useView();
  const { company, demo, reload } = useFarmData();
  const path = usePathname();
  // On a phone the settings stay folded so that the figures come first.
  const [open, setOpen] = useState(false);

  const leave = async () => {
    if (!demo) await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    chooseDemo(false);
    // A full load drops everything held in memory.
    window.location.assign('/login');
  };

  return (
    <div className="shell">
      <aside>
        <p className="brand">{BRAND.name}</p>
        <p className="company">{demo ? t('demoBadge') : company}</p>
        <nav>
          {PAGES.map(([href, key]) => (
            <Link
              key={href}
              href={href}
              aria-current={(href === '/' ? path === '/' : path.startsWith(href)) ? 'page' : undefined}
            >
              {t(key)}
            </Link>
          ))}
        </nav>
        <button type="button" className="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
          {t('settings')}
        </button>
        <div className={open ? 'settings open' : 'settings'}>
          <ViewControls />
          <div className="actions">
            <button type="button" onClick={reload}>
              {t('refresh')}
            </button>
            <button type="button" onClick={() => window.print()}>
              {t('print')}
            </button>
            <button type="button" onClick={() => void leave()}>
              {demo ? t('leaveDemo') : t('signOut')}
            </button>
          </div>
        </div>
      </aside>
      <main>{children}</main>
    </div>
  );
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const { t } = useView();
  return (
    <DataProvider
      loading={<p className="center">{t('loading')}</p>}
      failed={(retry) => (
        <div className="center">
          <p>{t('errReach')}</p>
          <button type="button" className="primary" onClick={retry}>
            {t('retry')}
          </button>
          <p>
            <Link href="/login">{t('signIn')}</Link>
          </p>
        </div>
      )}
    >
      <Frame>{children}</Frame>
    </DataProvider>
  );
}
