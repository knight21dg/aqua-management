/** Measures and the rules for comparing them. See docs/02-staff/web-dashboard.md §5. */
import * as calc from '@aquaflow/calc';
import { Dataset, num } from './dataset';
import type { StockBook } from './stock';
import { cropSummary, CropSummary } from './summary';
import type { Crop, Farm, Pond } from './types';

export const SQ_M_PER_ACRE = 4046.86;

/** One crop with everything needed to show and compare it. */
export interface CropView {
  crop: Crop;
  pond: Pond;
  farm: Farm | undefined;
  summary: CropSummary;
  /** Days from stocking to today, or to the last harvest once closed. */
  days: number | null;
}

/** Every crop of every pond, newest first. */
export function cropViews(data: Dataset, stock: StockBook, today: string): CropView[] {
  const ponds = new Map(data.ponds.map((p) => [p.id, p]));
  return data.crops.flatMap((crop) => {
    const pond = ponds.get(crop.pondId);
    if (!pond) return [];
    const summary = cropSummary(data, stock, crop, pond.areaM2, today);
    const end = summary.closed ? data.latest(crop.id, 'harvest')?.localDate : today;
    const days = crop.stockingDate && end ? calc.doc(crop.stockingDate, end).value : null;
    return [{ crop, pond, farm: data.find('farm', pond.farmId), summary, days }];
  });
}

export type Unit = 'days' | 'g' | 'gPerDay' | 'percent' | 'kg' | 'ratio' | 'paisePerKg' | 'paise';

export interface Metric {
  key: string;
  unit: Unit;
  /** Null when size or age drives the figure, so no pond is "best". */
  better: 'higher' | 'lower' | null;
  /** True when the figure depends on cost, which can be incomplete. */
  fromCost: boolean;
  /** True when a running crop's figure is an estimate. */
  estimatedWhileRunning: boolean;
  value(view: CropView): number | null;
}

const metric = (m: Omit<Metric, 'fromCost' | 'estimatedWhileRunning'> & Partial<Metric>): Metric => ({
  fromCost: false,
  estimatedWhileRunning: false,
  ...m,
});

const profitOf = (v: CropView) => (v.summary.closed ? v.summary.profitPaise : v.summary.expectedProfitPaise);

export const METRICS = [
  metric({ key: 'days', unit: 'days', better: null, value: (v) => v.days }),
  metric({ key: 'abw', unit: 'g', better: 'higher', value: (v) => v.summary.abwG }),
  metric({ key: 'adg', unit: 'gPerDay', better: 'higher', value: (v) => v.summary.adg }),
  metric({
    key: 'survival',
    unit: 'percent',
    better: 'higher',
    estimatedWhileRunning: true,
    value: (v) =>
      v.summary.closed
        ? v.summary.finalSurvivalPercent
        : v.summary.survivalBp === null
          ? null
          : v.summary.survivalBp / 100,
  }),
  metric({
    key: 'biomass',
    unit: 'kg',
    better: null,
    estimatedWhileRunning: true,
    value: (v) => (v.summary.biomassG === null ? null : v.summary.biomassG / 1000),
  }),
  metric({ key: 'feed', unit: 'kg', better: null, value: (v) => v.summary.feedG / 1000 }),
  metric({
    key: 'harvested',
    unit: 'kg',
    better: null,
    value: (v) => (v.summary.harvestedG > 0 ? v.summary.harvestedG / 1000 : null),
  }),
  metric({
    key: 'fcr',
    unit: 'ratio',
    better: 'lower',
    estimatedWhileRunning: true,
    // No feed entered is missing data, not a perfect ratio.
    value: (v) => (v.summary.feedG > 0 ? v.summary.fcr : null),
  }),
  metric({
    key: 'costPerKg',
    unit: 'paisePerKg',
    better: 'lower',
    fromCost: true,
    estimatedWhileRunning: true,
    value: (v) => (v.summary.costPaise > 0 ? v.summary.costPerKgPaise : null),
  }),
  metric({ key: 'cost', unit: 'paise', better: null, fromCost: true, value: (v) => v.summary.costPaise }),
  metric({
    key: 'revenue',
    unit: 'paise',
    better: null,
    value: (v) => (v.summary.harvestedG > 0 ? v.summary.revenuePaise : null),
  }),
  metric({ key: 'profit', unit: 'paise', better: 'higher', fromCost: true, estimatedWhileRunning: true, value: profitOf }),
  metric({
    key: 'profitPerAcre',
    unit: 'paise',
    better: 'higher',
    fromCost: true,
    estimatedWhileRunning: true,
    value: (v) => {
      const profit = profitOf(v);
      return profit === null ? null : calc.profitPerAcre(profit, v.pond.areaM2).value;
    },
  }),
  metric({ key: 'roi', unit: 'percent', better: 'higher', fromCost: true, value: (v) => v.summary.roiPercent }),
] as const satisfies readonly Metric[];

export type MetricKey = (typeof METRICS)[number]['key'];

export function metricByKey(key: string): Metric {
  const found = METRICS.find((m) => m.key === key);
  if (!found) throw new RangeError(`unknown measure ${key}`);
  return found;
}

/** Why a figure should not be trusted for ranking. */
const unreliable = (m: Metric, v: CropView) => m.fromCost && v.summary.costIncomplete;

export function median(values: readonly number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

export interface RankedRow {
  view: CropView;
  value: number | null;
  /** Value minus the group median. */
  fromMedian: number | null;
  standing: 'best' | 'worst' | null;
  unreliable: boolean;
}

/**
 * Compares a group on one measure. The group must be all running or all closed. Rows come best first
 * (largest first when the measure has no better direction); rows without a value come last.
 */
export function rankGroup(views: readonly CropView[], key: string): { median: number | null; rows: RankedRow[] } {
  if (new Set(views.map((v) => v.summary.closed)).size > 1) {
    throw new RangeError('estimates and final results are not ranked together');
  }
  const m = metricByKey(key);
  const rows = views.map((view) => ({ view, value: m.value(view), unreliable: unreliable(m, view) }));
  const counted = rows.flatMap((r) => (r.value === null || r.unreliable ? [] : [r.value]));
  const middle = median(counted);
  const low = Math.min(...counted);
  const high = Math.max(...counted);
  const ranks = m.better !== null && counted.length > 1 && low !== high;
  const direction = m.better === 'lower' ? 1 : -1;
  return {
    median: middle,
    rows: rows
      .map((r): RankedRow => {
        const usable = r.value !== null && !r.unreliable;
        let standing: RankedRow['standing'] = null;
        if (ranks && usable) {
          if (r.value === (m.better === 'higher' ? high : low)) standing = 'best';
          else if (r.value === (m.better === 'higher' ? low : high)) standing = 'worst';
        }
        return { ...r, standing, fromMedian: usable && middle !== null ? r.value! - middle : null };
      })
      .sort((a, b) =>
        a.value === null || b.value === null
          ? Number(a.value === null) - Number(b.value === null)
          : direction * (a.value - b.value),
      ),
  };
}

export interface Cell {
  value: number | null;
  estimated: boolean;
  unreliable: boolean;
  /** Against the baseline; null for the baseline itself or when either side is missing. */
  change: number | null;
  /** Percentage change; null when the baseline is zero or negative, where a percentage misleads. */
  changePercent: number | null;
  verdict: 'better' | 'worse' | null;
}

/** Crops side by side against one of them (WEB-05). */
export function sideBySide(views: readonly CropView[], baseline: number) {
  return METRICS.map((m: Metric) => {
    const base = views[baseline];
    const baseValue = base ? m.value(base) : null;
    const cells = views.map((view, i): Cell => {
      const value = m.value(view);
      const estimated = !view.summary.closed && m.estimatedWhileRunning;
      const cell: Cell = {
        value,
        estimated,
        unreliable: unreliable(m, view),
        change: null,
        changePercent: null,
        verdict: null,
      };
      if (i === baseline || !base || value === null || baseValue === null) return cell;
      cell.change = value - baseValue;
      if (baseValue > 0) cell.changePercent = (cell.change * 100) / baseValue;
      // A judgement needs like with like: same stage, and both sides trustworthy.
      const comparable =
        view.summary.closed === base.summary.closed && !cell.unreliable && !unreliable(m, base);
      if (comparable && m.better && cell.change !== 0) {
        cell.verdict = cell.change > 0 === (m.better === 'higher') ? 'better' : 'worse';
      }
      return cell;
    });
    return { metric: m, cells };
  });
}

const sum = <T>(rows: readonly T[], pick: (row: T) => number) => rows.reduce((total, row) => total + pick(row), 0);

/** Weighted figures of one group of crops: ratios of sums, over the crops that have both sides. */
function weigh(list: readonly CropView[]) {
  const weight = (v: CropView) => v.summary.harvestedG + (v.summary.closed ? 0 : (v.summary.biomassG ?? 0));
  const known = (v: CropView) => (v.summary.closed || v.summary.biomassG !== null) && weight(v) > 0;
  const fed = list.filter((v) => known(v) && v.summary.feedG > 0);
  const costed = list.filter((v) => known(v) && v.summary.costPaise > 0);
  const earned = list.filter((v) => profitOf(v) !== null);
  const profit = earned.length ? sum(earned, (v) => profitOf(v)!) : null;
  const earningArea = sum(earned, (v) => v.pond.areaM2);
  return {
    crops: list.length,
    /** Crops with weight and feed, which the weighted FCR uses. */
    cropsInRatios: fed.length,
    /** Crops with weight and cost, which the weighted cost per kg uses. */
    cropsInCostPerKg: costed.length,
    areaAcres: sum(list, (v) => v.pond.areaM2) / SQ_M_PER_ACRE,
    costPaise: sum(list, (v) => v.summary.costPaise),
    revenuePaise: sum(list, (v) => v.summary.revenuePaise),
    profitPaise: profit,
    /** Crops that have a profit figure. */
    cropsWithProfit: earned.length,
    fcr: calc.fcrFinal(sum(fed, (v) => v.summary.feedG), sum(fed, weight)).value,
    costPerKgPaise: calc.costPerKgFinal(sum(costed, (v) => v.summary.costPaise), sum(costed, weight)).value,
    profitPerAcrePaise: profit === null ? null : calc.profitPerAcre(profit, earningArea).value,
    costIncomplete: list.some((v) => v.summary.costIncomplete),
  };
}

function oneStage(views: readonly CropView[]) {
  if (new Set(views.map((v) => v.summary.closed)).size > 1) {
    throw new RangeError('estimates and final results are not added together');
  }
}

export type FarmRollup = ReturnType<typeof weigh> & { farm: Farm };

/** Weighted totals by farm: ratios of sums, never means of ratios (WEB-06). */
export function farmRollups(views: readonly CropView[]): FarmRollup[] {
  oneStage(views);
  const byFarm = new Map<string, CropView[]>();
  for (const v of views) {
    if (!v.farm) continue;
    byFarm.set(v.farm.id, [...(byFarm.get(v.farm.id) ?? []), v]);
  }
  return [...byFarm.values()].map((list) => ({ farm: list[0]!.farm!, ...weigh(list) }));
}

/** A figure of a group, with the number of crops that have it. Null when none has it. */
export interface Total {
  value: number | null;
  counted: number;
  of: number;
}

/** Headline figures of a group that is all running or all finished. */
export function groupTotals(views: readonly CropView[]) {
  oneStage(views);
  const total = (key: string): Total => {
    const m = metricByKey(key);
    // A cost of zero means nothing was entered, not that the crop was free.
    const values = views.flatMap((v) => {
      const value = m.value(v);
      return value === null || (key === 'cost' && value === 0) ? [] : [value];
    });
    return { value: values.length ? sum(values, (x) => x) : null, counted: values.length, of: views.length };
  };
  const w = weigh(views);
  const weighted = (value: number | null, counted: number): Total => ({ value, counted, of: views.length });
  return {
    crops: views.length,
    ponds: new Set(views.map((v) => v.pond.id)).size,
    biomassKg: total('biomass'),
    harvestedKg: total('harvested'),
    costPaise: total('cost'),
    revenuePaise: total('revenue'),
    /** Final profit of finished crops; expected profit of running ones. */
    profitPaise: total('profit'),
    fcr: weighted(w.fcr, w.cropsInRatios),
    costPerKgPaise: weighted(w.costPerKgPaise, w.cropsInCostPerKg),
    profitPerAcrePaise: weighted(w.profitPerAcrePaise, w.cropsWithProfit),
    cropsCostIncomplete: views.filter((v) => v.summary.costIncomplete).length,
  };
}

/** What a ranking says, for stating it in words. */
export function rankAnswer(key: string, ranked: { median: number | null; rows: RankedRow[] }) {
  const m = metricByKey(key);
  const usable = ranked.rows.filter((r) => r.value !== null && !r.unreliable);
  const values = usable.map((r) => r.value!);
  const high = Math.max(...values);
  const low = Math.min(...values);
  const first = m.better === 'lower' ? low : high;
  const last = m.better === 'lower' ? high : low;
  return {
    median: ranked.median,
    counted: usable.length,
    /** Every value is the same, so nothing leads. */
    level: usable.length > 1 && high === low,
    /** The best crops, or the largest when the measure has no better direction. */
    first: usable.filter((r) => r.value === first),
    /** The weakest, or the smallest. */
    last: usable.filter((r) => r.value === last),
    missing: ranked.rows.filter((r) => r.value === null).length,
    unreliable: ranked.rows.filter((r) => r.value !== null && r.unreliable).length,
  };
}

/** Which farm leads and which trails on profit per acre and cost per kg. Farms with short cost take no part. */
export function farmAnswer(rows: readonly FarmRollup[]) {
  const usable = rows.filter((r) => !r.costIncomplete);
  const ends = (pick: (r: FarmRollup) => number | null, better: 'higher' | 'lower') => {
    const sorted = usable
      .filter((r) => pick(r) !== null)
      .sort((a, b) => (better === 'higher' ? pick(b)! - pick(a)! : pick(a)! - pick(b)!));
    return sorted.length ? { counted: sorted.length, first: sorted[0]!, last: sorted.at(-1)! } : null;
  };
  return {
    profitPerAcre: ends((r) => r.profitPerAcrePaise, 'higher'),
    costPerKg: ends((r) => r.costPerKgPaise, 'lower'),
    unreliable: rows.length - usable.length,
  };
}

/** The measures one compared crop does better or worse on than the baseline. */
export function verdicts(rows: ReturnType<typeof sideBySide>, index: number) {
  const pick = (verdict: Cell['verdict']) =>
    rows.filter((row) => row.cells[index]?.verdict === verdict).map((row) => row.metric.key);
  return { better: pick('better'), worse: pick('worse') };
}

/** The measures of one crop, grouped for reading. Measures that cannot apply to its stage are left out. */
export function measureGroups(view: CropView) {
  const closed = view.summary.closed;
  const groups = [
    ['growth', ['days', 'abw', 'adg', 'biomass', 'harvested']],
    ['feed', ['feed', 'fcr', 'survival']],
    ['money', ['cost', 'revenue', 'costPerKg', 'profit', 'profitPerAcre', 'roi']],
  ] as const;
  return groups.map(([group, keys]) => {
    const measures = keys.map((key) => {
      const metric = metricByKey(key);
      return { metric, value: metric.value(view) };
    });
    return {
      group,
      shown: measures.filter((x) => x.value !== null),
      /** Would apply, but the entries for it are not there yet. */
      waiting: measures.filter((x) => {
        if (x.value !== null) return false;
        // A running crop has no return yet and need not have harvested; a closed one holds no stock.
        return closed ? x.metric.key !== 'biomass' : !['roi', 'harvested', 'revenue'].includes(x.metric.key);
      }),
    };
  });
}

export interface Point {
  x: number;
  y: number;
}

/** Average weight at each sampling, by day of culture, so crops line up by age. */
export function growthSeries(data: Dataset, view: CropView): Point[] {
  const start = view.crop.stockingDate;
  if (!start) return [];
  return data.records(view.crop.id, 'sampling').flatMap((r) => {
    const day = calc.doc(start, r.localDate).value;
    const weight = calc.abw(num(r, 'totalWeightG'), num(r, 'count')).value;
    return day === null || weight === null ? [] : [{ x: day, y: weight }];
  });
}

/** Feed given each day of culture, in kg. Days with no entry have no point. */
export function feedSeries(data: Dataset, view: CropView): Point[] {
  const start = view.crop.stockingDate;
  if (!start) return [];
  const days = new Map<number, number>();
  for (const r of data.records(view.crop.id, 'feed')) {
    const day = calc.doc(start, r.localDate).value;
    if (day !== null) days.set(day, (days.get(day) ?? 0) + num(r, 'quantityG'));
  }
  return [...days].map(([x, grams]) => ({ x, y: grams / 1000 }));
}

/** One water value by day of culture. Several readings in a day keep the lowest and highest. */
export function waterSeries(data: Dataset, view: CropView, key: string): { x: number; low: number; high: number }[] {
  const start = view.crop.stockingDate;
  if (!start) return [];
  const days = new Map<number, { x: number; low: number; high: number }>();
  for (const r of data.records(view.crop.id, 'water')) {
    const value = r.data[key] as number | undefined;
    const x = calc.doc(start, r.localDate).value;
    if (value === undefined || x === null) continue;
    const day = days.get(x) ?? { x, low: value, high: value };
    day.low = Math.min(day.low, value);
    day.high = Math.max(day.high, value);
    days.set(x, day);
  }
  return [...days.values()];
}
