import * as calc from '@aquaflow/calc';
import { Dataset, num } from './dataset';
import type { StockBook } from './stock';
import type { Crop, Fact } from './types';

/** Everything shown for one crop. Null means there is not enough data yet. */
export interface CropSummary {
  closed: boolean;
  doc: number | null;
  abwG: number | null;
  countPerKg: number | null;
  adg: number | null;
  survivalBp: number | null;
  /** True when the owner typed the survival figure. */
  survivalByOwner: boolean;
  liveCount: number | null;
  biomassG: number | null;
  feedG: number;
  harvestedG: number;
  fcr: number | null;
  costPaise: number;
  /** The part of costPaise that came from stock used on this pond. */
  stockCostPaise: number;
  /** Set on a closed crop when today's bills would give its stock a different cost. */
  stockCostNowPaise: number | null;
  /** True when some stock used has no purchase entered, so cost is too low. */
  costIncomplete: boolean;
  revenuePaise: number;
  costPerKgPaise: number | null;
  expectedProfitPaise: number | null;
  /** Set once the crop is closed. */
  profitPaise: number | null;
  roiPercent: number | null;
  profitPerAcrePaise: number | null;
  finalSurvivalPercent: number | null;
}

/** Average weight of one animal in a sample, in grams. */
export const weightOf = (sample: Fact) => calc.abw(num(sample, 'totalWeightG'), num(sample, 'count')).value;

/**
 * Whether a sample's average weight is hard to believe, as when the weight of one shrimp is typed for the whole
 * sample. `previous` is the sample before it, if there is one. Mirrors unlikelySample in the phone app.
 */
export function unlikelySample(
  count: number,
  totalWeightG: number,
  date: string,
  { stockingDate, previous }: { stockingDate?: string | null; previous?: { date: string; averageG: number } },
): { averageG: number; previousG: number | null } | null {
  const averageG = totalWeightG / count;
  const daysFrom = (start: string) => calc.doc(start, date).value ?? 0;
  const unlikely =
    averageG > 100 ||
    (previous
      ? // Shrimp do not shrink, and seldom gain as much as a gram a day.
        averageG < previous.averageG * 0.8 || averageG > previous.averageG + daysFrom(previous.date) + 1
      : !!stockingDate && daysFrom(stockingDate) >= 30 && averageG < 0.5);
  return unlikely ? { averageG, previousG: previous?.averageG ?? null } : null;
}

/**
 * Mirrors apps/mobile/lib/features/farm/domain/summary.dart. packages/calc-spec/crop-fixtures.json holds
 * both to the same answers (WEB-14).
 */
export function cropSummary(
  data: Dataset,
  stock: StockBook,
  crop: Crop,
  areaM2: number,
  today: string,
): CropSummary {
  const s: CropSummary = {
    closed: crop.status === 'closed',
    doc: null,
    abwG: null,
    countPerKg: null,
    adg: null,
    survivalBp: null,
    survivalByOwner: false,
    liveCount: null,
    biomassG: null,
    feedG: 0,
    harvestedG: 0,
    fcr: null,
    costPaise: 0,
    stockCostPaise: 0,
    stockCostNowPaise: null,
    costIncomplete: false,
    revenuePaise: 0,
    costPerKgPaise: null,
    expectedProfitPaise: null,
    profitPaise: null,
    roiPercent: null,
    profitPerAcrePaise: null,
    finalSurvivalPercent: null,
  };
  const id = crop.id;
  const stocked = crop.plCount ?? null;
  if (crop.stockingDate && !s.closed) s.doc = calc.doc(crop.stockingDate, today).value;

  const samples = data.records(id, 'sampling');
  const last = samples.at(-1);
  if (last) {
    s.abwG = weightOf(last);
    s.countPerKg = calc.countPerKg(s.abwG ?? 0).value;
  }
  const previous = samples.at(-2);
  if (last && previous) {
    const days = calc.doc(previous.localDate, last.localDate).value;
    s.adg = calc.adg(s.abwG!, weightOf(previous)!, days ?? 0).value;
  }

  s.feedG = data.records(id, 'feed').reduce((sum, r) => sum + num(r, 'quantityG'), 0);

  let harvestedCount = 0;
  let partialCount = 0;
  const prices = new Map(data.money(id, 'harvest_money').map((m) => [m.recordId, m]));
  for (const h of data.records(id, 'harvest')) {
    const grams = num(h, 'weightG');
    const count = (grams / 1000) * num(h, 'countPerKg');
    s.harvestedG += grams;
    harvestedCount += count;
    if (h.data.final !== true) partialCount += count;
    const money = prices.get(h.id);
    if (money) {
      s.revenuePaise += calc.revenue(grams, num(money, 'pricePerKgPaise'), num(money, 'deductionsPaise')).value!;
    }
  }

  s.costPaise = data.money(id, 'expense').reduce((sum, m) => sum + num(m, 'amountPaise'), 0);
  let now = 0;
  let nowIncomplete = false;
  for (const r of data.records(id)) {
    const use = stock.uses.get(r.id);
    if (!use) continue;
    s.stockCostPaise += use.costPaise;
    if (use.shortQuantity > 0) s.costIncomplete = true;
    const live = stock.live.get(r.id)!;
    now += live.costPaise;
    if (live.shortQuantity > 0) nowIncomplete = true;
  }
  if (s.closed && (now !== s.stockCostPaise || nowIncomplete !== s.costIncomplete)) s.stockCostNowPaise = now;
  s.costPaise += s.stockCostPaise;

  if (stocked !== null && !s.closed) {
    const override = data.latest(id, 'survival');
    if (override) {
      s.survivalByOwner = true;
      s.survivalBp = num(override, 'survivalBp');
    } else {
      // Recorded deaths only, so this is likely to be optimistic.
      const dead = data.records(id, 'mortality').reduce((sum, r) => sum + num(r, 'count'), 0);
      const alive = Math.min(Math.max(stocked - dead, 0), stocked);
      s.survivalBp = Math.round((alive * 10_000) / stocked);
    }
    s.liveCount = calc.liveCount(stocked, s.survivalBp, Math.round(partialCount)).value;
    if (s.abwG !== null) {
      const kg = calc.biomassKg(s.liveCount!, s.abwG).value;
      if (kg !== null) s.biomassG = Math.round(kg * 1000);
    }
  }

  if (s.closed) {
    s.fcr = calc.fcrFinal(s.feedG, s.harvestedG).value;
    s.costPerKgPaise = calc.costPerKgFinal(s.costPaise, s.harvestedG).value;
    s.profitPaise = calc.profit(s.revenuePaise, s.costPaise).value!;
    s.roiPercent = calc.roiPercent(s.profitPaise, s.costPaise).value;
    s.profitPerAcrePaise = calc.profitPerAcre(s.profitPaise, areaM2).value;
    if (stocked !== null) s.finalSurvivalPercent = calc.survivalPercent(Math.round(harvestedCount), stocked).value;
  } else if (s.biomassG !== null) {
    s.fcr = calc.fcrRunning(s.feedG, s.biomassG, s.harvestedG).value;
    s.costPerKgPaise = calc.costPerKgRunning(s.costPaise, s.harvestedG, s.biomassG).value;
    const price = data.money(id, 'expected_price').at(-1);
    if (price) {
      s.expectedProfitPaise = calc.expectedProfit(
        s.revenuePaise,
        s.biomassG,
        num(price, 'pricePerKgPaise'),
        num(price, 'deductionBp'),
        s.costPaise,
      ).value;
    }
  }
  return s;
}
