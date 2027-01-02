'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { chooseDemo, DataProvider, useFarmData } from '../../components/data';
import { FarmFilter, Origin, roleName } from '../../components/domain';
import { NoticeProvider } from '../../components/forms';
import { LanguageSwitch, useView, ViewControls } from '../../components/view';
import { FARM_PACK, mayOpen, menuPages } from '../../lib/access';
import { clock } from '../../lib/format';
import type { Key } from '../../lib/i18n';
import { BRAND } from '../../lib/theme';

/** The menu holds only what this person's role works with. */
function useMenu(): [Key, [string, Key][]][] {
  const { can, packs } = useFarmData();
  const groups = new Map<Key, [string, Key][]>();
  for (const page of menuPages(can, packs)) {
    // Those who see money have an overview of it; the others have their day's work.
    const label = page.href === '/' && can('money.view') ? 'navOverview' : page.label;
    groups.set(page.group, [...(groups.get(page.group) ?? []), [page.href, label]]);
  }
  return [...groups];
}

const Line = ({ path }: { path: string }) => (
  <svg viewBox="0 0 24 24" width={22} height={22} aria-hidden="true">
    <path d={path} />
  </svg>
);

/** Help, language, colours, printing and signing out: needed now and then, so folded away. */
function Account() {
  const { t } = useView();
  const { demo, role, loadedAt } = useFarmData();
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
          <p className="note">{t('yourRole', { role: roleName(t, role) })}</p>
          <p className="note">{t('loadedAt', { time: clock(loadedAt) })}</p>
          <Link className="line" href="/help">
            <Line path="M12 6c-2-2-5-2-9-2v14c4 0 7 0 9 2 2-2 5-2 9-2V4c-4 0-7 0-9 2zM12 6v14" />
            {t('resources')}
          </Link>
          <Link className="line" href="/help#issue" onClick={() => setOpen(false)}>
            <Line path="M4 15v-3a8 8 0 0 1 16 0v3M4 14h3v5H4zM17 14h3v5h-3zM19 19c0 2-2 3-5 3" />
            {t('raiseIssue')}
          </Link>
          <Link className="line" href="/settings">
            <Line path="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-5 3-7 8-7s8 2 8 7" />
            {t('navSettings')}
          </Link>
          <LanguageSwitch />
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
          <button type="button" className="line" onClick={() => void leave()}>
            <Line path="M10 4H5v16h5M9 12h12M17 8l4 4-4 4" />
            {demo ? t('leaveDemo') : t('signOut')}
          </button>
        </div>
      )}
    </div>
  );
}

/** The same on every page: which farm, a refresh button and the account. Everything else is in the account panel. */
function TopBar() {
  const { t } = useView();
  const { data, farmId, loadedAt, today, reload, refreshing, refreshFailed } = useFarmData();
  const path = usePathname();
  // The Farms page compares all farms, a crop belongs to one farm whatever is chosen, and a party's account covers all.
  const comparesFarms = path.startsWith('/farms');
  const filtered = !comparesFarms && !path.startsWith('/crops/') && !path.startsWith('/parties/') && !path.startsWith('/settings');
  const time = clock(loadedAt);

  return (
    <>
      <div className="topbar">
        <div className="scope">
          {filtered && <FarmFilter />}
          {comparesFarms && <span className="note">{t('farmsAllHere')}</span>}
        </div>
        <div className="tools">
          <span className="unseen" role="status">
            {refreshing ? t('refreshing') : t('loadedAt', { time })}
          </span>
          <button type="button" className="icon" onClick={reload} disabled={refreshing} aria-label={t('refresh')} title={`${t('refresh')} · ${t('loadedAt', { time })}`}>
            <Line path="M20 11a8 8 0 1 0-2 6M20 4v7h-7" />
          </button>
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
  const { company, demo, role, can, packs } = useFarmData();
  const router = useRouter();
  const groups = useMenu();
  const path = usePathname();
  // On narrow screens the menu is folded behind one button.
  const [menu, setMenu] = useState(false);
  useEffect(() => setMenu(false), [path]);
  // A business without a farm has no farm overview: it starts on the company's own page.
  const farm = packs.includes(FARM_PACK);
  useEffect(() => {
    if (!farm && path === '/') router.replace('/company');
  }, [farm, path, router]);

  // A crop belongs to no menu item of its own: the page it was opened from stays marked.
  const cropPage = path.startsWith('/crops/');
  const last = useRef('/');
  if (!cropPage) last.current = path;
  const here = cropPage ? last.current : path;
  const isHere = (href: string) => (href === '/' ? here === '/' : here.startsWith(href));
  const home: [string, Key] = farm ? ['/', can('money.view') ? 'navOverview' : 'navHome'] : ['/company', 'navCompany'];
  const current = groups.flatMap(([, pages]) => pages).find(([href]) => isHere(href)) ?? home;

  return (
    <div className="shell">
      <aside onKeyDown={(e) => e.key === 'Escape' && setMenu(false)}>
        <div className="identity">
          <p className="brand">
            <img src="/brand/mark.png" width={40} height={40} alt="" />
            <span>
              Aqua<span className="flow">Flow</span>
            </span>
          </p>
          <p className="company">{demo ? t('demoBadge') : `${company} · ${roleName(t, role)}`}</p>
        </div>
        <button type="button" className="menu-toggle" aria-expanded={menu} aria-controls="menu" onClick={() => setMenu(!menu)}>
          {t('menu')}: <strong>{t(current[1])}</strong> <span aria-hidden="true">{menu ? '▴' : '▾'}</span>
        </button>
        <nav id="menu" className={menu ? 'open' : undefined} aria-label={t('mainMenu')}>
          {groups.map(([group, pages]) => (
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
          <main>
            <NoticeProvider>
              {mayOpen(path, can, packs) ? (
                children
              ) : (
                <div className="center">
                  <p>{t(mayOpen(path, can, [FARM_PACK]) ? 'why_pack_off' : 'notYourRole')}</p>
                  <Link href={home[0]}>{t(home[1])}</Link>
                </div>
              )}
            </NoticeProvider>
          </main>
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
