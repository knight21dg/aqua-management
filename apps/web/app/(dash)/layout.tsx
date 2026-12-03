'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { chooseDemo, DataProvider, useFarmData } from '../../components/data';
import { FarmFilter, Origin } from '../../components/domain';
import { LanguageSwitch, useView, ViewControls } from '../../components/view';
import { clock } from '../../lib/format';
import type { Key } from '../../lib/i18n';
import { BRAND } from '../../lib/theme';

const GROUPS: [Key, [string, Key][]][] = [
  ['grpMonitor', [['/', 'navOverview']]],
  [
    'grpCompare',
    [
      ['/ponds', 'navPonds'],
      ['/crops', 'navCrops'],
      ['/farms', 'navFarms'],
    ],
  ],
  [
    'grpBusiness',
    [
      ['/money', 'navMoney'],
      ['/stock', 'navStock'],
    ],
  ],
];

/** Colours, printing and signing out: needed now and then, so folded away. */
function Account() {
  const { t } = useView();
  const { demo } = useFarmData();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  const leave = async () => {
    if (!demo) await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    chooseDemo(false);
    // A full load drops everything held in memory.
    window.location.assign('/login');
  };

  return (
    <div className="account" ref={box}>
      <button ref={button} type="button" aria-expanded={open} aria-controls="account" onClick={() => setOpen(!open)}>
        <span className="wide-only">{t('account')}</span>
        <span className="narrow-only">{t('accountShort')}</span> <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div id="account" className="panel">
          <ViewControls />
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              // Let the panel close before the page is drawn on paper.
              setTimeout(() => window.print(), 50);
            }}
          >
            {t('print')}
          </button>
          <button type="button" onClick={() => void leave()}>
            {demo ? t('leaveDemo') : t('signOut')}
          </button>
        </div>
      )}
    </div>
  );
}

/** The same on every page: which farm, how fresh the figures are, and the account. */
function TopBar() {
  const { t } = useView();
  const { data, farmId, loadedAt, today, reload, refreshing, refreshFailed } = useFarmData();
  const path = usePathname();
  // The Farms page compares all farms, and a crop belongs to one farm whatever is chosen.
  const comparesFarms = path.startsWith('/farms');
  const filtered = !comparesFarms && !path.startsWith('/crops/');
  const time = clock(loadedAt);

  return (
    <>
      <div className="topbar">
        <div className="scope">
          {filtered && <FarmFilter />}
          {comparesFarms && <span className="note">{t('farmsAllHere')}</span>}
        </div>
        <div className="tools">
          <span className="note" role="status">
            {refreshing ? t('refreshing') : t('loadedAt', { time })}
          </span>
          <button type="button" onClick={reload} disabled={refreshing}>
            {t('refresh')}
          </button>
          <LanguageSwitch />
          <Account />
        </div>
      </div>
      {refreshFailed && (
        <p className="warning-note" role="alert">
          {t('refreshFailed', { time })}
        </p>
      )}
      {/* On paper there is no top bar, so the page says what it shows. */}
      <p className="print-only">
        {filtered && `${t('farm')}: ${farmId ? data.nameOf('farm', farmId) : t('allFarms')} · `}
        {t('loadedAt', { time: `${today} ${time}` })}
      </p>
    </>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const { t } = useView();
  const { company, demo } = useFarmData();
  const path = usePathname();
  // On narrow screens the menu is folded behind one button.
  const [menu, setMenu] = useState(false);
  useEffect(() => setMenu(false), [path]);

  // A crop belongs to no menu item of its own: the page it was opened from stays marked.
  const cropPage = path.startsWith('/crops/');
  const last = useRef('/');
  if (!cropPage) last.current = path;
  const here = cropPage ? last.current : path;
  const isHere = (href: string) => (href === '/' ? here === '/' : here.startsWith(href));
  const current = GROUPS.flatMap(([, pages]) => pages).find(([href]) => isHere(href)) ?? ['/', 'navOverview' as Key];

  return (
    <div className="shell">
      <aside onKeyDown={(e) => e.key === 'Escape' && setMenu(false)}>
        <div className="identity">
          <p className="brand">{BRAND.name}</p>
          <p className="company">{demo ? t('demoBadge') : company}</p>
        </div>
        <button type="button" className="menu-toggle" aria-expanded={menu} aria-controls="menu" onClick={() => setMenu(!menu)}>
          {t('menu')}: <strong>{t(current[1])}</strong> <span aria-hidden="true">{menu ? '▴' : '▾'}</span>
        </button>
        <nav id="menu" className={menu ? 'open' : undefined} aria-label={t('mainMenu')}>
          {GROUPS.map(([group, pages]) => (
            <div key={group} className="nav-group">
              <p>{t(group)}</p>
              {pages.map(([href, key]) => (
                <Link key={href} href={href} onClick={() => setMenu(false)} aria-current={isHere(href) ? 'page' : undefined}>
                  {t(key)}
                </Link>
              ))}
            </div>
          ))}
        </nav>
      </aside>
      <div className="content">
        <TopBar />
        <Origin.Provider value={current}>
          <main>{children}</main>
        </Origin.Provider>
      </div>
    </div>
  );
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const { t } = useView();
  return (
    <DataProvider
      loading={
        <p className="center" role="status">
          {t('loading')}
        </p>
      }
      failed={(retry) => (
        <div className="center" role="alert">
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
