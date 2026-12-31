'use client';

/** Pieces that show farm facts, shared by several pages. */
import { AttentionItem, contactLinks, CropView, dealerDues, Metric, Pond, PondState, Priority, Unit, WaterAlert } from '@aquaflow/farm';
import Link from 'next/link';
import { createContext, useContext } from 'react';
import { mayOpen } from '../lib/access';
import { bare, byUnit, decimals1, number, rupees } from '../lib/format';
import type { Key } from '../lib/i18n';
import { op } from '../lib/ops';
import { useFarmData } from './data';
import { ActionButton } from './forms';
import { Badge, Select, Stat, Tone } from './ui';
import { useResidueText } from './medicine';
import { useView } from './view';
import { AlertVisits } from './visits';

export const metricName = (key: string) => `m_${key}` as Key;

const HELP: Record<string, Key> = { cost: 'h_costOne', revenue: 'h_revenueOne', profit: 'h_profitOne' };
/** The line that says what a measure means. */
export const metricHelp = (key: string) => HELP[key] ?? (`h_${key}` as Key);

/** The name of a measure, saying so when a running crop's figure means something narrower. */
export function useMeasureName() {
  const { t } = useView();
  const running: Record<string, Key> = { profit: 'expectedProfit', profitPerAcre: 'expectedPerAcre', cost: 'costSoFar' };
  return (key: string, isRunning: boolean) => t((isRunning && running[key]) || metricName(key));
}

/** Stock amounts: thousandths of the product's unit, with the unit in words. */
export function useQuantity() {
  const { t } = useView();
  const { data } = useFarmData();
  return (productId: string, thousandths: number) => ({
    quantity: decimals1(thousandths / 1000),
    unit: t(`unit_${data.find('product', productId)?.unit ?? 'kg'}` as Key),
  });
}

/** The page a crop was opened from, for the way back and the menu mark. */
export const Origin = createContext<[string, Key]>(['/', 'navOverview']);
export const useOrigin = () => useContext(Origin);

export function useUnits() {
  const { t } = useView();
  const unit: Record<Unit, string> = {
    days: '',
    g: 'g',
    gPerDay: t('u_gPerDay'),
    percent: '%',
    kg: 'kg',
    ratio: '',
    paisePerKg: '₹/kg',
    paise: '₹',
  };
  const head = (label: string, u: Unit) => (unit[u] ? `${label} (${unit[u]})` : label);
  return {
    /** A column or row heading: the label and its unit. */
    head,
    metricHead: (m: Metric, label = t(metricName(m.key))) => head(label, m.unit),
    /** A value standing on its own, with its unit. */
    show: (u: Unit, value: number) =>
      u === 'gPerDay'
        ? `${number(value)} ${t('u_gPerDay')}`
        : u === 'days'
          ? `${bare(u, value)} ${t('u_days')}`
          : byUnit(u, value),
  };
}

export function FarmFilter() {
  const { t } = useView();
  const { data, farmId, setFarmId } = useFarmData();
  if (data.farms.length < 2) return null;
  return (
    <Select
      label={t('farm')}
      value={farmId}
      onChange={setFarmId}
      options={[['', t('allFarms')], ...data.farms.map((f): [string, string] => [f.id, f.name])]}
    />
  );
}

/** "Pond 3" and, with several farms, which farm. */
export function useNames() {
  const { data } = useFarmData();
  return {
    pond: (pond: Pond) => (data.farms.length > 1 ? `${pond.name} · ${data.nameOf('farm', pond.farmId)}` : pond.name),
    crop: (v: CropView) => `${v.pond.name} · ${v.crop.stockingDate ?? v.crop.startDate}`,
    /** The farm, when there is more than one to tell apart. */
    farmOf: (pond: Pond) => (data.farms.length > 1 ? data.nameOf('farm', pond.farmId) : undefined),
  };
}

/** A pond's name on one line, with the farm or crop date under it. */
export function PondName({ pond, href, under }: { pond: Pond; href?: string; under?: string }) {
  const names = useNames();
  const second = under ?? names.farmOf(pond);
  return (
    <span className="name">
      {href ? <Link href={href}>{pond.name}</Link> : <span>{pond.name}</span>}
      {second && <small>{second}</small>}
    </span>
  );
}

/** A figure, with words under it when it is an estimate or its cost is incomplete. */
export function Figure({
  metric,
  value,
  view,
  mark = false,
  unit = false,
}: {
  metric: Metric;
  value: number | null;
  view: CropView;
  /** Say "Estimate" here, where estimates and final results stand side by side. */
  mark?: boolean;
  /** Write the unit with the value, where no heading names it. */
  unit?: boolean;
}) {
  const { t } = useView();
  const { show } = useUnits();
  if (value === null) return <span className="missing">–</span>;
  return (
    <>
      {unit ? show(metric.unit, value) : bare(metric.unit, value)}
      {mark && !view.summary.closed && metric.estimatedWhileRunning && <small>{t('estimate')}</small>}
      {metric.fromCost && view.summary.costIncomplete && <small className="short-cost">{t('incomplete')}</small>}
    </>
  );
}

export const STATE_TONE: Record<PondState, Tone> = {
  danger: 'critical',
  watch: 'warning',
  noEntry: 'warning',
  noReading: 'none',
  good: 'good',
  preparing: 'none',
  idle: 'none',
};

export const stateName = (state: PondState) => `st_${state}` as Key;

export function PondStatus({ state }: { state: PondState }) {
  const { t } = useView();
  return <Badge tone={STATE_TONE[state]}>{t(stateName(state))}</Badge>;
}

export function useAlertText() {
  const { t } = useView();
  return (a: WaterAlert) => {
    const values = { value: number(a.value), limit: number(a.limit) };
    const what = a.breach === 'low' ? t('below', values) : a.breach === 'high' ? t('above', values) : t('swing', values);
    return `${t(`p_${a.parameter}`)}: ${what}`;
  };
}

const PRIORITY_TONE: Record<Priority, Tone> = { urgent: 'critical', important: 'warning', check: 'none' };

/** What happened, in a sentence. */
function useSentence() {
  const { t } = useView();
  const { data, can, packs } = useFarmData();
  const quantity = useQuantity();
  const alertText = useAlertText();
  const residueText = useResidueText();
  /** The words for a code the server sent, if this dashboard knows it. */
  const known = (key: string) => {
    const text = t(key as Key) as string | undefined;
    return text ?? undefined;
  };
  return (item: AttentionItem): string => {
    switch (item.kind) {
      case 'water':
        return t('saWater', { what: alertText(item.alert), date: item.alert.date });
      case 'deaths':
        return t('saDeaths', { n: number(item.alert.count), percent: item.alert.percent, date: item.alert.date });
      case 'residue':
        return residueText(item.risk);
      case 'review':
        return [
          t('saReview', { type: known(`e_${item.type}`) ?? t('e_other'), date: item.date }),
          item.reason ? known(`r_${item.reason}`) : undefined,
          mayOpen('/review', can, packs) ? t('saDecide') : undefined,
        ]
          .filter(Boolean)
          .join(' ');
      case 'noEntry':
        return t('saNoEntry');
      case 'lowStock': {
        const { low } = item;
        const left = { product: data.nameOf('product', low.productId), ...quantity(low.productId, low.quantity) };
        if (low.quantity === 0) return t('saOutOfStock', left);
        return low.daysLeft !== null && low.minQuantity === null ? t('saLowDays', { ...left, n: low.daysLeft }) : t('saLow', left);
      }
      case 'expiry': {
        const name = data.nameOf('product', item.productId);
        const product = item.batchNo ? t('saBatch', { product: name, batch: item.batchNo }) : name;
        return t(item.expired ? 'saExpired' : 'saExpiring', { product, date: item.expiryDate });
      }
      case 'stockCost':
        return t('saStockCost', { closed: rupees(item.closedPaise), now: rupees(item.nowPaise) });
      case 'unbought':
        return t('saUnbought');
    }
  };
}

/** Whether someone has seen a water alert, and the button to say so. Absent until the server has raised it. */
function Seen({ alert }: { alert: WaterAlert }) {
  const { t } = useView();
  const { data, can, send } = useFarmData();
  const stored = data.openAlert(alert);
  if (!stored) return null;
  if (stored.ackedAt) return <Badge tone="none">{t('alertSeen')}</Badge>;
  if (!can('entry.create')) return null;
  return (
    <ActionButton
      label={t('alertAck')}
      title={t('alertAck')}
      note={t('alertAckNote')}
      submit={t('alertAck')}
      build={() => () => send(op('alert.ack', { id: stored.id }))}
    />
  );
}

function Visits({ pond, alert }: { pond: Pond; alert: WaterAlert }) {
  const { data } = useFarmData();
  const alertText = useAlertText();
  const stored = data.openAlert(alert);
  return stored ? <AlertVisits pond={pond} alert={stored} reason={alertText(alert)} /> : null;
}

/** Matters waiting for the owner, most pressing first: how urgent, where, what, and where to look. */
export function AttentionList({ items, here = false }: { items: AttentionItem[]; here?: boolean }) {
  const { t } = useView();
  const { data, can, packs } = useFarmData();
  const sentence = useSentence();

  const link = (item: AttentionItem): [string, Key] | null => {
    // A held entry is decided in one place, whatever it is.
    if (item.kind === 'review' && mayOpen('/review', can, packs)) return ['/review', 'openReview'];
    if (item.cropId) return [`/crops/${item.cropId}`, 'openCrop'];
    return mayOpen('/stock', can, packs) ? ['/stock', 'openStock'] : null;
  };

  return (
    <ol className={here ? 'attention here' : 'attention'}>
      {items.map((item, i) => {
        const pond = data.find('pond', item.pondId);
        const farm = item.farmId ? data.nameOf('farm', item.farmId) : null;
        const to = link(item);
        return (
          <li key={i} className={item.priority}>
            <Badge tone={PRIORITY_TONE[item.priority]}>{t(`pr_${item.priority}`)}</Badge>
            {!here && (
              <span className="where">
                {pond ? <PondName pond={pond} /> : farm ? t('farmStore', { farm }) : t('wholeCompany')}
              </span>
            )}
            <div className="what">
              {sentence(item)} {item.kind === 'water' && <Seen alert={item.alert} />}
              {item.kind === 'water' && pond && <Visits pond={pond} alert={item.alert} />}
            </div>
            {!here && to && <Link href={to[0]}>{t(to[1])}</Link>}
          </li>
        );
      })}
    </ol>
  );
}

/** What the company owes its dealers, or has paid them ahead. */
export function DuesStat() {
  const { t } = useView();
  const { data } = useFarmData();
  const { netPaise, advancePaise } = dealerDues(data);
  const ahead = netPaise < 0;
  return (
    <Stat
      label={t(ahead ? 'k_ahead' : 'k_dues')}
      value={rupees(Math.abs(netPaise))}
      help={t('h_dues')}
      href="/money#dealers"
      basis={!ahead && advancePaise > 0 ? t('advanceNote', { amount: rupees(advancePaise) }) : undefined}
    />
  );
}

/** What each measure of a page means. */
export function Meanings({ metrics }: { metrics: readonly (readonly [string, Key])[] }) {
  const { t } = useView();
  return (
    <details className="meanings">
      <summary>{t('meanings')}</summary>
      <dl>
        {metrics.map(([label, help]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{t(help)}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

/** A role's name in the viewer's words; a role made by the company keeps its own. */
export const roleName = (t: (key: Key) => string, role: string) => (t(`role_${role}` as Key) as string | undefined) ?? role;

/** Call and WhatsApp for one person. The links open the viewer's own apps. */
export function Contact({ mobile, person }: { mobile?: string | null; person: string }) {
  const { t } = useView();
  const links = contactLinks(mobile);
  if (!links) return null;
  return (
    <span className="contact">
      <a href={links.call} aria-label={`${t('call')}: ${person}`}>
        {t('call')}
      </a>
      <a href={links.whatsapp} target="_blank" rel="noopener noreferrer" aria-label={`${t('whatsapp')}: ${person}`}>
        {t('whatsapp')}
      </a>
    </span>
  );
}
