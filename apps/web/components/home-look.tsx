'use client';

/** The top of the home page: photos of the main work, every page as a picture, and how ponds and water are. */
import { addDays, pondRows, waterAlerts } from '@aquaflow/farm';
import Link from 'next/link';
import { ReactNode } from 'react';
import { mayOpen, menuPages } from '../lib/access';
import { number } from '../lib/format';
import type { Key } from '../lib/i18n';
import { pondsHref, recordsHref } from '../lib/records';
import { useFarmData } from './data';
import { useView } from './view';

/** The photos and their licences are listed in apps/mobile/assets/photos/README.md. */
const PHOTOS: { href: string; photo: string; title: Key; note: Key }[] = [
  { href: '/setup', photo: 'ponds', title: 'navSetup', note: 'photoPonds' },
  { href: '/today', photo: 'check', title: 'navToday', note: 'photoToday' },
  { href: '/alerts', photo: 'aerator', title: 'navAlerts', note: 'photoAlerts' },
  { href: '/money', photo: 'catch', title: 'navMoney', note: 'photoMoney' },
];

/** Drawn on a 24 by 24 grid. */
const ICONS: Record<string, string> = {
  '/today': 'M9 11l3 3 8-8M20 12v7a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h10',
  '/review': 'M5 21V4h13l-3 4 3 4H5',
  '/alerts': 'M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 22h4',
  '/visits': 'M12 21c-4-5-7-8-7-12a7 7 0 0 1 14 0c0 4-3 7-7 12zM9 9l2 2 4-4',
  '/setup': 'M2 7c3-3 5 3 8 0s5 3 8 0 3 0 4 0M2 12c3-3 5 3 8 0s5 3 8 0 3 0 4 0M2 17c3-3 5 3 8 0s5 3 8 0 3 0 4 0',
  '/ponds': 'M5 20V11M12 20V4M19 20v-6',
  '/crops': 'M3 17l6-6 4 4 8-9M15 6h6v6',
  '/farms': 'M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6',
  '/money': 'M3 6h18v13H3zM3 10h18M15 15h3',
  '/parties': 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20c0-4 2-6 6-6s6 2 6 6M16 14c4 0 6 2 6 6',
  '/stock': 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10',
  '/team': 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-5 3-7 8-7s8 2 8 7',
  '/records': 'M6 3h10l3 3v15H6zM9 9h7M9 13h7M9 17h4',
  '/monthly': 'M5 4h14v17H5zM5 9h14M9 2v4M15 2v4M9 17v-3M12 17v-5M15 17v-2',
  '/history': 'M4 12a8 8 0 1 1 3 6M4 20v-5h5M12 8v5l3 2',
};

const DROP = 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z';
const BUBBLES = 'M8 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM17 9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM17 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4z';

const Icon = ({ path }: { path: string }) => (
  <span className="round-icon">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={path} />
    </svg>
  </span>
);

export function PhotoLinks() {
  const { t } = useView();
  const { can, packs } = useFarmData();
  return (
    <div className="photos no-print">
      {PHOTOS.filter((p) => mayOpen(p.href, can, packs)).map((p) => (
        <Link key={p.href} href={p.href} className="photo-card">
          <strong>{t(p.title)}</strong>
          <span>{t(p.note)}</span>
          <img src={`/photos/${p.photo}.jpg`} alt="" />
        </Link>
      ))}
    </div>
  );
}

/** A photo with words beside it and, in blue, the page it opens. */
const LINKS: { href: string; photo: string; title: Key; link: Key }[] = [
  { href: '/ponds', photo: 'check', title: 'trackFarm', link: 'navPonds' },
  { href: '/monthly', photo: 'catch', title: 'aquaReport', link: 'navMonthly' },
];

export function LinkCards() {
  const { t } = useView();
  const { can, packs } = useFarmData();
  return (
    <div className="link-cards no-print">
      {LINKS.filter((l) => mayOpen(l.href, can, packs)).map((l) => (
        <Link key={l.href} href={l.href}>
          <img src={`/photos/${l.photo}.jpg`} alt="" />
          <span>
            {t(l.title)}
            <strong>{t(l.link)} ›</strong>
          </span>
        </Link>
      ))}
    </div>
  );
}

/** Only pages this person may open; the same rule as the menu. */
export function ActionCenter() {
  const { t } = useView();
  const { can, packs } = useFarmData();
  return (
    <section className="card action-center no-print">
      <h2>{t('actionCenter')}</h2>
      <p className="note">{t('actionCenterNote')}</p>
      <div className="action-grid">
        {menuPages(can, packs)
          .filter((p) => ICONS[p.href])
          .map((p) => (
            <Link key={p.href} href={p.href}>
              <Icon path={ICONS[p.href]!} />
              {t(p.label)}
            </Link>
          ))}
      </div>
    </section>
  );
}

/** One half of a card: a picture with a tick or a warning, a figure and what it is. It opens the entries behind it. */
function Half({ picture, good, value, label, href }: { picture: ReactNode; good: boolean | null; value: string; label: string; href: string }) {
  return (
    <Link href={href} className="half">
      <span className="marked">
        {picture}
        {good !== null && (
          <span className={good ? 'mark good' : 'mark bad'} aria-hidden="true">
            {good ? '✓' : '!'}
          </span>
        )}
      </span>
      <strong>{value}</strong>
      <span>{label} ›</span>
    </Link>
  );
}

/** Ponds and water at a glance. A pond without a recent reading is never counted as good. */
export function FarmGlance() {
  const { t } = useView();
  const { data, allViews, farmId, today, can, packs } = useFarmData();
  const rows = pondRows(data, allViews, today, farmId);
  const running = rows.filter((r) => r.state !== 'idle' && r.state !== 'preparing');
  if (!running.length) return null;

  const good = running.filter((r) => r.state === 'good').length;
  const issues = running.filter((r) => r.state === 'danger' || r.state === 'watch').length;
  const unknown = running.length - good - issues;

  const ponds = new Set(rows.map((r) => r.pond.id));
  const alerts = waterAlerts(data, today).filter((a) => ponds.has(a.pondId));
  const since = addDays(today, -1);
  /** The latest value of each pond, today's or yesterday's only, lowest first. */
  const latest = (key: 'ph' | 'doMgL') =>
    rows
      .flatMap((r) => {
        const crop = data.activeCrop(r.pond.id);
        const found = crop && data.records(crop.id, 'water').filter((w) => w.localDate >= since && w.data[key] != null).at(-1);
        return found ? [found.data[key] as number] : [];
      })
      .sort((a, b) => a - b);
  const ph = latest('ph');
  const oxygen = latest('doMgL');
  const fine = (values: number[], key: string) => (values.length ? !alerts.some((a) => a.parameter === key) : null);
  const phRange = ph.length ? [...new Set([ph[0]!, ph.at(-1)!])].map(number).join(' – ') : '–';

  const pond = <img src="/photos/pond_round.jpg" width={72} height={72} alt="" />;
  const link = (href: string) => mayOpen(href, can, packs) && <Link href={href}>{t('view')}</Link>;
  return (
    <div className="two">
      <section className="card glance">
        <header>
          <h2>{t('pondStatus')}</h2>
          {link('/setup')}
        </header>
        <div className="halves">
          <Half picture={pond} good={good ? true : null} value={String(good)} label={t('pondsGood')} href={pondsHref('good')} />
          <Half picture={pond} good={issues ? false : null} value={String(issues)} label={t('pondsIssue')} href={pondsHref('issue')} />
        </div>
        {unknown > 0 && <p className="note"><Link href={pondsHref('unknown')}>{t('pondsUnknown', { n: unknown })}</Link></p>}
      </section>
      <section className="card glance">
        <header>
          <h2>{t('waterQuality')}</h2>
          <Link href={recordsHref('water')}>{t('view')}</Link>
        </header>
        <div className="halves">
          <Half picture={<Icon path={DROP} />} good={fine(ph, 'ph')} value={phRange} label={ph.length ? 'pH' : `pH · ${t('st_noReading')}`} href={recordsHref('water', { read: 'ph' })} />
          <Half
            picture={<Icon path={BUBBLES} />}
            good={fine(oxygen, 'doMgL')}
            value={oxygen.length ? `${number(oxygen[0]!)} mg/L` : '–'}
            label={oxygen.length ? t('lowestOxygen') : t('st_noReading')}
            href={recordsHref('water', { read: 'doMgL' })}
          />
        </div>
        <p className="note">{t('lastTwoDays')}</p>
      </section>
    </div>
  );
}
