/**
 * What an assistant may ask about a farm. One list, used by the MCP server (server.ts) and by the Claude
 * API example (ask.ts). Every tool only reads, and every figure comes from packages/farm-ts, so an answer
 * matches the dashboard. A model must never do the farm's arithmetic itself.
 */
import {
  attentionList,
  Change,
  CropView,
  cropViews,
  Dataset,
  buyerDues,
  dealerDues,
  demoChanges,
  groupTotals,
  metricByKey,
  pondRows,
  rankGroup,
  stockBook,
} from '@aquaflow/farm';
import { z } from 'zod';

export interface Farm {
  data: Dataset;
  stock: ReturnType<typeof stockBook>;
  views: CropView[];
  today: string;
}

export function loadFarm(changes: Change[], today: string): Farm {
  const data = new Dataset(changes);
  const stock = stockBook(data);
  return { data, stock, views: cropViews(data, stock, today), today };
}

/** The invented sample company: safe to experiment with, needs no account or server. */
export const sampleFarm = (today = new Date().toISOString().slice(0, 10)) => loadFarm(demoChanges(today), today);

const rupees = (paise: number | null) => (paise === null ? null : Math.round(paise) / 100);

/** One crop in words a reader understands: units in the names, null where there is no data. */
function describe(farm: Farm, view: CropView) {
  const { crop, pond, summary, days } = view;
  const value = (key: string) => metricByKey(key).value(view);
  return {
    pond: pond.name,
    farm: view.farm?.name ?? null,
    cropStockedOn: crop.stockingDate ?? null,
    stage: summary.closed ? 'finished' : 'running',
    figuresAreEstimates: !summary.closed,
    costIsIncomplete: summary.costIncomplete,
    dayOfCulture: days,
    averageWeightGrams: value('abw'),
    survivalPercent: value('survival'),
    feedUsedKg: value('feed'),
    feedConversionRatio: value('fcr'),
    totalCostRupees: rupees(summary.costPaise),
    costPerKgRupees: rupees(value('costPerKg')),
    [summary.closed ? 'profitRupees' : 'expectedProfitIfHarvestedTodayRupees']: rupees(value('profit')),
    asOf: farm.today,
  };
}

const MEASURES = ['fcr', 'costPerKg', 'abw', 'adg', 'survival', 'profitPerAcre', 'profit'] as const;

/** Gives each tool's run function the type of its own arguments. */
function tool<S extends z.ZodRawShape>(definition: {
  name: string;
  description: string;
  input: S;
  run: (farm: Farm, input: z.infer<z.ZodObject<S>>) => unknown;
}) {
  return definition;
}

export const TOOLS = [
  tool({
    name: 'what_needs_attention',
    description:
      'Matters waiting for the farm owner today, most urgent first: water readings outside safe ranges, ponds with no entry today, entries held for review, stock problems. Use this first for questions like "what should I do today".',
    input: {},
    run: (farm) =>
      attentionList(farm.data, farm.views, farm.today).map((item) => ({
        ...item,
        pond: item.pondId ? farm.data.nameOf('pond', item.pondId) : null,
        farm: item.farmId ? farm.data.nameOf('farm', item.farmId) : null,
      })),
  }),
  tool({
    name: 'list_ponds',
    description: 'Every pond with its water state today and the figures of its current or latest crop.',
    input: {},
    run: (farm) =>
      pondRows(farm.data, farm.views, farm.today).map((row) => ({
        pond: row.pond.name,
        farm: row.farm?.name ?? null,
        waterState: row.state,
        crop: row.latest ? describe(farm, row.latest) : null,
      })),
  }),
  tool({
    name: 'compare_ponds',
    description:
      'Ranks ponds on one measure, with the group median. Running and finished crops are never ranked together. Measures: fcr (feed conversion ratio, lower is better), costPerKg, abw (average body weight, grams), adg (daily growth, grams), survival (percent), profitPerAcre, profit. Money values are in paise.',
    input: {
      measure: z.enum(MEASURES).describe('The measure to rank on'),
      stage: z.enum(['running', 'finished']).describe('Which crops to compare'),
    },
    run: (farm, { measure, stage }) => {
      const group = farm.views.filter((v) => v.summary.closed === (stage === 'finished'));
      const ranked = rankGroup(group, measure);
      return {
        measure,
        stage,
        better: metricByKey(measure).better,
        median: ranked.median,
        crops: ranked.rows.map((r) => ({
          pond: r.view.pond.name,
          farm: r.view.farm?.name ?? null,
          cropStockedOn: r.view.crop.stockingDate ?? null,
          value: r.value,
          standing: r.standing,
          notRankedBecauseCostIsIncomplete: r.unreliable,
        })),
      };
    },
  }),
  tool({
    name: 'pond_history',
    description: 'All crops of one pond, newest first, to see how it did before. Give the pond name, e.g. "Pond 3".',
    input: { pond: z.string().min(1).max(80).describe('Pond name') },
    run: (farm, { pond }) => {
      const crops = farm.views.filter((v) => v.pond.name.toLowerCase() === pond.trim().toLowerCase());
      return crops.length
        ? crops.map((v) => describe(farm, v))
        : { error: `No pond named "${pond}".`, ponds: farm.data.ponds.map((p) => p.name) };
    },
  }),
  tool({
    name: 'money_summary',
    description:
      'Cost, harvest income and profit of running crops (estimates) and finished crops (final), what is owed to dealers and what buyers owe.',
    input: {},
    run: (farm) => {
      const stage = (closed: boolean) => {
        const t = groupTotals(farm.views.filter((v) => v.summary.closed === closed));
        return {
          crops: t.crops,
          costRupees: rupees(t.costPaise.value),
          harvestIncomeRupees: rupees(t.revenuePaise.value),
          [closed ? 'profitRupees' : 'expectedProfitRupees']: rupees(t.profitPaise.value),
          cropsWithAProfitFigure: t.profitPaise.counted,
          cropsWithIncompleteCost: t.cropsCostIncomplete,
        };
      };
      const dues = dealerDues(farm.data);
      const sales = buyerDues(farm.data);
      return {
        running: stage(false),
        finished: stage(true),
        owedToDealersRupees: rupees(dues.netPaise),
        owedByBuyersRupees: rupees(sales.owedPaise),
        buyers: sales.buyers.map((b) => ({ name: b.buyer.name, owesRupees: rupees(b.paise) })),
        dealers: dues.dealers.map((d) => ({ name: d.dealer.name, owedRupees: rupees(d.paise) })),
      };
    },
  }),
];
