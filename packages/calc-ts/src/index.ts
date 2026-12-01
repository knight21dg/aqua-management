/** Mirrors packages/calc-dart. Behaviour is fixed by packages/calc-spec/golden-vectors.json. */
export const FORMULA_VERSION = 1;
const SQ_M_PER_ACRE = 4046.86;

export interface CalcResult {
  formulaId: string;
  formulaVersion: number;
  value: number | null;
  unit: string;
  inputs: Record<string, number | string>;
  estimated: boolean;
  /** Set only when value is null. */
  reason?: string;
}

/** Half away from zero. */
export function round(x: number, places: number): number {
  const f = 10 ** places;
  const r = (Math.sign(x) * Math.floor(Math.abs(x) * f + 0.5)) / f;
  return r === 0 ? 0 : r; // never -0
}

type Inputs = CalcResult['inputs'];

function ok(formulaId: string, unit: string, inputs: Inputs, raw: number, places = 4, estimated = false): CalcResult {
  return { formulaId, formulaVersion: FORMULA_VERSION, unit, inputs, estimated, value: round(raw, places) };
}

function na(formulaId: string, unit: string, inputs: Inputs, reason: string): CalcResult {
  return { formulaId, formulaVersion: FORMULA_VERSION, unit, inputs, estimated: false, value: null, reason };
}

/** Dates are farm-local calendar dates, YYYY-MM-DD. */
export function doc(stockingDate: string, today: string): CalcResult {
  const inputs = { stockingDate, today };
  const days = (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${stockingDate}T00:00:00Z`)) / 86_400_000;
  if (Number.isNaN(days)) return na('doc', 'day', inputs, 'bad_date');
  return days < 0 ? na('doc', 'day', inputs, 'before_stocking') : ok('doc', 'day', inputs, days, 0);
}

export function density(plStocked: number, areaM2: number): CalcResult {
  const i = { plStocked, areaM2 };
  return areaM2 > 0 ? ok('density', 'pl/m2', i, plStocked / areaM2) : na('density', 'pl/m2', i, 'no_area');
}

export function abw(sampleWeightG: number, sampleCount: number): CalcResult {
  const i = { sampleWeightG, sampleCount };
  return sampleCount > 0 ? ok('abw', 'g', i, sampleWeightG / sampleCount) : na('abw', 'g', i, 'no_sample');
}

export function countPerKg(abwG: number): CalcResult {
  const i = { abwG };
  return abwG > 0 ? ok('countPerKg', 'pcs/kg', i, 1000 / abwG) : na('countPerKg', 'pcs/kg', i, 'no_sample');
}

export function adg(abwNowG: number, abwPreviousG: number, days: number): CalcResult {
  const i = { abwNowG, abwPreviousG, days };
  return days > 0 ? ok('adg', 'g/day', i, (abwNowG - abwPreviousG) / days) : na('adg', 'g/day', i, 'no_interval');
}

export function liveCount(plStocked: number, survivalBp: number, partialHarvestCount: number): CalcResult {
  const i = { plStocked, survivalBp, partialHarvestCount };
  const live = Math.max(0, (plStocked * survivalBp) / 10_000 - partialHarvestCount);
  return ok('liveCount', 'pcs', i, live, 0, true);
}

export function biomassKg(live: number, abwG: number): CalcResult {
  const i = { live, abwG };
  return abwG > 0 ? ok('biomassKg', 'kg', i, (live * abwG) / 1000, 4, true) : na('biomassKg', 'kg', i, 'no_sample');
}

export function dailyFeedKg(biomass: number, feedingRateBp: number): CalcResult {
  return ok('dailyFeedKg', 'kg', { biomass, feedingRateBp }, (biomass * feedingRateBp) / 10_000, 4, true);
}

/** Check-tray suggestion for the next meal, to the nearest 100 g. The farmer decides. */
export function nextFeedG(lastFeedG: number, adjustBp: number): CalcResult {
  const i = { lastFeedG, adjustBp };
  return lastFeedG > 0
    ? ok('nextFeedG', 'g', i, round((lastFeedG * (10_000 + adjustBp)) / 1_000_000, 0) * 100, 0, true)
    : na('nextFeedG', 'g', i, 'no_feed');
}

export function fcrFinal(feedG: number, harvestedG: number): CalcResult {
  const i = { feedG, harvestedG };
  return harvestedG > 0 ? ok('fcrFinal', 'ratio', i, feedG / harvestedG) : na('fcrFinal', 'ratio', i, 'no_weight');
}

export function fcrRunning(feedG: number, biomassG: number, harvestedG: number): CalcResult {
  const i = { feedG, biomassG, harvestedG };
  const weight = biomassG + harvestedG;
  return weight > 0 ? ok('fcrRunning', 'ratio', i, feedG / weight, 4, true) : na('fcrRunning', 'ratio', i, 'no_weight');
}

export function survivalPercent(harvestedCount: number, plStocked: number): CalcResult {
  const i = { harvestedCount, plStocked };
  return plStocked > 0
    ? ok('survivalPercent', '%', i, (harvestedCount * 100) / plStocked)
    : na('survivalPercent', '%', i, 'no_stocking');
}

export function costPerKgFinal(costPaise: number, harvestedG: number): CalcResult {
  const i = { costPaise, harvestedG };
  return harvestedG > 0
    ? ok('costPerKgFinal', 'paise/kg', i, (costPaise * 1000) / harvestedG, 0)
    : na('costPerKgFinal', 'paise/kg', i, 'no_weight');
}

export function costPerKgRunning(costPaise: number, harvestedG: number, biomassG: number): CalcResult {
  const i = { costPaise, harvestedG, biomassG };
  const weight = harvestedG + biomassG;
  return weight > 0
    ? ok('costPerKgRunning', 'paise/kg', i, (costPaise * 1000) / weight, 0, true)
    : na('costPerKgRunning', 'paise/kg', i, 'no_weight');
}

export function revenue(weightG: number, pricePerKgPaise: number, deductionsPaise: number): CalcResult {
  const i = { weightG, pricePerKgPaise, deductionsPaise };
  return ok('revenue', 'paise', i, (weightG * pricePerKgPaise) / 1000 - deductionsPaise, 0);
}

export function profit(revenuePaise: number, costPaise: number): CalcResult {
  return ok('profit', 'paise', { revenuePaise, costPaise }, revenuePaise - costPaise, 0);
}

export function profitPerAcre(profitPaise: number, areaM2: number): CalcResult {
  const i = { profitPaise, areaM2 };
  return areaM2 > 0
    ? ok('profitPerAcre', 'paise/acre', i, profitPaise / (areaM2 / SQ_M_PER_ACRE), 0)
    : na('profitPerAcre', 'paise/acre', i, 'no_area');
}

export function roiPercent(profitPaise: number, costPaise: number): CalcResult {
  const i = { profitPaise, costPaise };
  return costPaise > 0 ? ok('roiPercent', '%', i, (profitPaise * 100) / costPaise) : na('roiPercent', '%', i, 'no_cost');
}

/** "If harvested today": excludes all future cost. */
export function expectedProfit(
  realisedRevenuePaise: number,
  biomassG: number,
  pricePerKgPaise: number,
  deductionBp: number,
  costSoFarPaise: number,
): CalcResult {
  const i = { realisedRevenuePaise, biomassG, pricePerKgPaise, deductionBp, costSoFarPaise };
  const standing = (((biomassG * pricePerKgPaise) / 1000) * (10_000 - deductionBp)) / 10_000;
  return ok('expectedProfit', 'paise', i, realisedRevenuePaise + standing - costSoFarPaise, 0, true);
}

export interface FifoResult {
  /** Cost of each use, in the order given. */
  costs: number[];
  /** Quantity of each use for which no purchase exists. It carries no cost. */
  short: number[];
  leftQuantity: number;
  leftValue: number;
}

/**
 * First in, first out. Batches are [quantity, total paise] oldest first; uses are quantities in the order they
 * happened. Quantities are whole thousandths of a unit. Each batch is priced cumulatively, so its slices add up
 * to exactly what was paid.
 */
export function fifo(batches: [number, number][], uses: number[]): FifoResult {
  const whole = (n: number) => Number.isInteger(n) && n >= 0;
  if (!batches.every(([q, p]) => whole(q) && q > 0 && whole(p)) || !uses.every(whole)) {
    throw new RangeError('quantities and amounts must be whole and >= 0');
  }
  const priced = (paise: number, used: number, quantity: number) =>
    Number((BigInt(paise) * BigInt(used) * BigInt(2) + BigInt(quantity)) / (BigInt(quantity) * BigInt(2)));
  let batch = 0;
  let taken = 0;
  const costs: number[] = [];
  const short: number[] = [];
  for (const use of uses) {
    let left = use;
    let cost = 0;
    while (left > 0 && batch < batches.length) {
      const [quantity, paise] = batches[batch]!;
      const slice = Math.min(left, quantity - taken);
      cost += priced(paise, taken + slice, quantity) - priced(paise, taken, quantity);
      taken += slice;
      left -= slice;
      if (taken === quantity) {
        batch++;
        taken = 0;
      }
    }
    costs.push(cost);
    short.push(left);
  }
  let leftQuantity = 0;
  let leftValue = 0;
  batches.slice(batch).forEach(([quantity, paise], i) => {
    const used = i === 0 ? taken : 0;
    leftQuantity += quantity - used;
    leftValue += paise - priced(paise, used, quantity);
  });
  return { costs, short, leftQuantity, leftValue };
}

/**
 * Largest-remainder split of whole paise by whole-number weights. Shares always sum to the total.
 * Ties go to the earlier index. Returns null when there is no basis to split on.
 */
export function allocate(totalPaise: number, weights: number[]): number[] | null {
  if (weights.some((w) => !Number.isInteger(w) || w < 0)) throw new RangeError('weights must be whole and >= 0');
  const w = weights.map((x) => BigInt(x));
  const zero = BigInt(0);
  const sum = w.reduce((a, b) => a + b, zero);
  if (sum === zero) return null;
  const sign = totalPaise < 0 ? -1 : 1;
  const total = BigInt(Math.abs(totalPaise));
  const parts = w.map((x, index) => ({ index, share: (total * x) / sum, rem: (total * x) % sum }));
  let left = Number(total - parts.reduce((a, p) => a + p.share, zero));
  for (const p of [...parts].sort((a, b) => (a.rem === b.rem ? a.index - b.index : a.rem > b.rem ? -1 : 1))) {
    if (left-- <= 0) break;
    p.share += BigInt(1);
  }
  return parts.map((p) => (p.share === zero ? 0 : sign * Number(p.share)));
}
