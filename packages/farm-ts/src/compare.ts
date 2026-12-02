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

export interface FarmRollup {
  farm: Farm;
  crops: number;
  /** Crops with weight and feed, which the weighted ratios use. */
  cropsInRatios: number;
  areaAcres: number;
  costPaise: number;
  revenuePaise: number;
  profitPaise: number | null;
  /** Crops that have a profit figure. */
  cropsWithProfit: number;
  fcr: number | null;
  costPerKgPaise: number | null;
  profitPerAcrePaise: number | null;
  costIncomplete: boolean;
}

/** Weighted totals by farm: ratios of sums, never means of ratios (WEB-06). */
export function farmRollups(views: readonly CropView[]): FarmRollup[] {
  if (new Set(views.map((v) => v.summary.closed)).size > 1) {
    throw new RangeError('estimates and final results are not added together');
  }
  const byFarm = new Map<string, CropView[]>();
  for (const v of views) {
    if (!v.farm) continue;
    byFarm.set(v.farm.id, [...(byFarm.get(v.farm.id) ?? []), v]);
  }
  const sum = <T>(rows: T[], pick: (row: T) => number) => rows.reduce((total, row) => total + pick(row), 0);
  return [...byFarm.values()].map((list) => {
    const weight = (v: CropView) => v.summary.harvestedG + (v.summary.closed ? 0 : (v.summary.biomassG ?? 0));
    const known = (v: CropView) => (v.summary.closed || v.summary.biomassG !== null) && weight(v) > 0;
    const fed = list.filter((v) => known(v) && v.summary.feedG > 0);
    const costed = list.filter((v) => known(v) && v.summary.costPaise > 0);
    const earned = list.filter((v) => profitOf(v) !== null);
    const profit = earned.length ? sum(earned, (v) => profitOf(v)!) : null;
    const earningArea = sum(earned, (v) => v.pond.areaM2);
    return {
      farm: list[0]!.farm!,
      crops: list.length,
      cropsInRatios: fed.length,
      areaAcres: sum(list, (v) => v.pond.areaM2) / SQ_M_PER_ACRE,
      costPaise: sum(list, (v) => v.summary.costPaise),
      revenuePaise: sum(list, (v) => v.summary.revenuePaise),
      profitPaise: profit,
      cropsWithProfit: earned.length,
      fcr: calc.fcrFinal(sum(fed, (v) => v.summary.feedG), sum(fed, weight)).value,
      costPerKgPaise: calc.costPerKgFinal(sum(costed, (v) => v.summary.costPaise), sum(costed, weight)).value,
      profitPerAcrePaise: profit === null ? null : calc.profitPerAcre(profit, earningArea).value,
      costIncomplete: list.some((v) => v.summary.costIncomplete),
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
