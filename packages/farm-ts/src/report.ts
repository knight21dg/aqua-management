/** One crop on paper, for the farm or for a buyer (HRV-04, RPT-01, part of HRV-08). */
import { Dataset, num } from './dataset';
import { saleOf } from './ledger';
import { bannedProduct, contentsMissing } from './medicine';
import type { Crop, Fact, Money, Product } from './types';
import { addDays, checkValue, limitsOf, PARAMETERS, ParameterKey } from './water';

export interface HarvestLine {
  id: string;
  date: string;
  weightG: number;
  countPerKg: number;
  final: boolean;
  buyer: string | null;
  /** Null when no price is entered, or when the reader may not see money. */
  pricePerKgPaise: number | null;
  deductionsPaise: number | null;
  salePaise: number | null;
}

export interface MedicineLine {
  id: string;
  date: string;
  product: Product | undefined;
  productId: string;
  quantity: number;
  /** The banned substance it names, if any. */
  banned: string | null;
  /** A medicine whose contents nobody wrote, so it could not be checked. */
  unknown: boolean;
  /** The first day harvest is allowed after it, when it has a waiting time. */
  freeFrom: string | null;
  /** A harvest was taken before that day. */
  early: boolean;
  reason: string | null;
}

export interface FeedLine {
  /** Null when the feed was entered without a name. */
  name: string | null;
  quantityG: number;
}

export interface WaterLine {
  parameter: ParameterKey;
  low: number;
  high: number;
  readings: number;
  /** Readings outside the farm's limits as they are set now. */
  outside: number;
  min: number | null;
  max: number | null;
}

export interface CropReport {
  harvests: HarvestLine[];
  /** Everything put in the pond except feed and fuel, oldest first. */
  medicines: MedicineLine[];
  /** Largest first. */
  feeds: FeedLine[];
  water: WaterLine[];
  /** Laboratory reports, oldest first. */
  labs: Fact[];
  /** Deaths written down, which is rarely all of them. */
  deaths: number;
  /** Entries of this crop waiting for a decision. They are not in the report. */
  held: number;
}

/** Harvests without a price make income and profit too low. */
export const pricesMissing = (r: CropReport): boolean => r.harvests.some((h) => h.pricePerKgPaise === null);

const text = (value: unknown): string | null => (typeof value === 'string' && value.trim() ? value.trim() : null);

export function cropReport(data: Dataset, crop: Crop): CropReport {
  const prices = new Map(data.money(crop.id, 'harvest_money').map((m): [string | null | undefined, Money] => [m.recordId, m]));
  const harvests = data.records(crop.id, 'harvest').map((r): HarvestLine => {
    const price = prices.get(r.id);
    return {
      id: r.id,
      date: r.localDate,
      weightG: num(r, 'weightG'),
      countPerKg: num(r, 'countPerKg'),
      final: r.data.final === true,
      buyer: data.find('party', price?.data.buyerId as string | undefined)?.name ?? text(r.data.buyer),
      pricePerKgPaise: price ? num(price, 'pricePerKgPaise') : null,
      deductionsPaise: price ? num(price, 'deductionsPaise') : null,
      salePaise: price ? saleOf(data, price) : null,
    };
  });

  const medicines = data.records(crop.id).flatMap((r): MedicineLine[] => {
    if (r.type !== 'treatment' && r.type !== 'issue') return [];
    const productId = r.data.productId as string;
    const product = data.find('product', productId);
    const banned = bannedProduct(product);
    // Feed and fuel given out are not treatments, unless what they contain is banned.
    if (r.type === 'issue' && !banned && (product?.type === 'feed' || product?.type === 'diesel')) return [];
    const wait = Number(r.data.withdrawalDays ?? 0);
    const freeFrom = wait > 0 ? addDays(r.localDate, wait) : null;
    return [
      {
        id: r.id,
        date: r.localDate,
        product,
        productId,
        quantity: num(r, 'quantity'),
        banned,
        unknown: contentsMissing(product),
        freeFrom,
        early: freeFrom !== null && harvests.some((h) => h.date >= r.localDate && h.date < freeFrom),
        reason: text(r.data.reason) ?? text(r.data.note),
      },
    ];
  });

  const fed = new Map<string | null, number>();
  for (const r of data.records(crop.id, 'feed')) {
    const name = data.find('product', r.data.productId as string | undefined)?.name ?? text(r.data.brand);
    fed.set(name, (fed.get(name) ?? 0) + num(r, 'quantityG'));
  }

  const farmId = data.find('pond', crop.pondId)?.farmId;
  const limits = farmId ? limitsOf(data, farmId) : {};
  const water = PARAMETERS.flatMap((p): WaterLine[] => {
    const values = data.records(crop.id, 'water').flatMap((r) => (r.data[p.key] == null ? [] : [r.data[p.key] as number]));
    if (!values.length) return [];
    return [
      {
        parameter: p.key,
        low: values.reduce((a, b) => Math.min(a, b)),
        high: values.reduce((a, b) => Math.max(a, b)),
        readings: values.length,
        outside: values.filter((v) => checkValue(p.key, v, limits)).length,
        min: (p.min && limits[p.min]) ?? null,
        max: (p.max && limits[p.max]) ?? null,
      },
    ];
  });

  return {
    harvests,
    medicines,
    feeds: [...fed].map(([name, quantityG]) => ({ name, quantityG })).sort((a, b) => b.quantityG - a.quantityG),
    water,
    labs: data.records(crop.id, 'lab'),
    deaths: data.records(crop.id, 'mortality').reduce((sum, r) => sum + num(r, 'count'), 0),
    held: [...data.heldRecords, ...data.heldMoney].filter((r) => r.cropId === crop.id).length,
  };
}
