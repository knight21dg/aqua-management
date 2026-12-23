/** Money and stock read-outs (WEB-08, WEB-09). */
import * as calc from '@aquaflow/calc';
import { byText, Dataset, num, str } from './dataset';
import type { StockBook } from './stock';
import type { Money, Party } from './types';
import { addDays } from './water';

export const COST_CATEGORIES = [
  'seed',
  'feed',
  'medicine',
  'power',
  'diesel',
  'labour',
  'lease',
  'repairs',
  'other',
] as const;
export type CostCategory = (typeof COST_CATEGORIES)[number];

function categoryOfProduct(type: string | undefined): CostCategory {
  if (type === 'feed' || type === 'diesel') return type;
  return ['medicine', 'mineral', 'probiotic', 'chemical'].includes(type ?? '') ? 'medicine' : 'other';
}

/** Typed expenses plus the cost of stock used, by category, for the given crops. */
export function costBreakdown(data: Dataset, stock: StockBook, cropIds: readonly string[]) {
  const totals = Object.fromEntries(COST_CATEGORIES.map((c) => [c, 0])) as Record<CostCategory, number>;
  for (const id of cropIds) {
    for (const m of data.money(id, 'expense')) totals[str(m, 'category') as CostCategory] += num(m, 'amountPaise');
    for (const r of data.records(id)) {
      const use = stock.uses.get(r.id);
      if (use) totals[categoryOfProduct(data.find('product', str(r, 'productId'))?.type)] += use.costPaise;
    }
  }
  return COST_CATEGORIES.map((category) => ({ category, paise: totals[category] }))
    .filter((row) => row.paise > 0)
    .sort((a, b) => b.paise - a.paise);
}

/** Credit purchases and payments of one dealer, oldest first. */
export function dealerEntries(data: Dataset, dealerId: string): Money[] {
  return data.activeMoney.filter(
    (m) =>
      m.data.dealerId === dealerId &&
      (m.type === 'dealer_payment' || (m.type === 'purchase' && m.data.payment === 'credit')),
  );
}

/** What the company owes the dealer, starting from the opening balance set when the party was added. Negative means paid in advance. */
export function dealerBalance(data: Dataset, dealerId: string): number {
  return dealerEntries(data, dealerId).reduce(
    (sum, m) => (m.type === 'purchase' ? sum + num(m, 'totalPaise') : sum - num(m, 'amountPaise')),
    data.find('party', dealerId)?.openingBalancePaise ?? 0,
  );
}

/** What a harvest was sold for, after deductions. */
export function saleOf(data: Dataset, price: Money): number {
  const harvest = data.find('record', price.recordId);
  return harvest ? calc.revenue(num(harvest, 'weightG'), num(price, 'pricePerKgPaise'), num(price, 'deductionsPaise')).value! : 0;
}

/** Harvests sold to one buyer and what the buyer has paid, oldest first. */
export function buyerEntries(data: Dataset, buyerId: string): Money[] {
  return data.activeMoney.filter((m) => m.data.buyerId === buyerId && (m.type === 'harvest_money' || m.type === 'buyer_payment'));
}

/** What the buyer owes the company, starting from the opening balance. Negative means paid in advance. */
export function buyerBalance(data: Dataset, buyerId: string): number {
  return buyerEntries(data, buyerId).reduce(
    (sum, m) => (m.type === 'harvest_money' ? sum + saleOf(data, m) : sum - num(m, 'amountPaise')),
    // An opening balance is written from the company's side: below zero, the buyer owes.
    0 - (data.find('party', buyerId)?.openingBalancePaise ?? 0),
  );
}

/** What buyers owe. An advance from one buyer is not taken off what another owes. */
export function buyerDues(data: Dataset) {
  const buyers: { buyer: Party; paise: number }[] = data.parties
    .filter((p) => p.kind === 'buyer')
    .map((buyer) => ({ buyer, paise: buyerBalance(data, buyer.id) }))
    .filter((b) => !b.buyer.hidden || b.paise !== 0)
    .sort((a, b) => b.paise - a.paise || byText(a.buyer.name, b.buyer.name));
  const add = (list: number[]) => list.reduce((a, b) => a + b, 0);
  return {
    owedPaise: add(buyers.map((b) => Math.max(b.paise, 0))),
    advancePaise: add(buyers.map((b) => Math.max(-b.paise, 0))),
    buyers,
  };
}

/** Splits an amount by weight into whole paise that add up to it exactly. */
export function splitPaise(total: number, weights: readonly number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0) return weights.map(() => 0);
  const exact = weights.map((w) => (total * w) / sum);
  const shares = exact.map(Math.floor);
  let left = total - shares.reduce((a, b) => a + b, 0);
  // The paise left over go to the shares that lost most by rounding down.
  const order = exact.map((e, i) => ({ i, lost: e - Math.floor(e) })).sort((a, b) => b.lost - a.lost || a.i - b.i);
  for (let k = 0; left > 0; k = (k + 1) % order.length, left--) shares[order[k]!.i]!++;
  return shares;
}

/** How one share of a farm's bill remembers the bill (MNY-02). */
export interface SharedMark {
  id: string;
  by: 'area' | 'equal';
}
export const sharedMark = (m: Money) => m.data.shared as SharedMark | undefined;

export interface SharedCost extends SharedMark {
  localDate: string;
  category: string;
  note: string | null;
  /** The counted shares together. */
  paise: number;
  shares: Money[];
}

/** Farm bills split over ponds, newest first. */
export function sharedCosts(data: Dataset): SharedCost[] {
  const bills = new Map<string, SharedCost>();
  for (const m of data.activeMoney) {
    const mark = m.type === 'expense' ? sharedMark(m) : undefined;
    if (!mark) continue;
    const bill = bills.get(mark.id) ?? {
      ...mark,
      localDate: m.localDate,
      category: str(m, 'category'),
      note: (m.data.note as string | undefined) ?? null,
      paise: 0,
      shares: [],
    };
    bill.paise += num(m, 'amountPaise');
    bill.shares.push(m);
    bills.set(mark.id, bill);
  }
  return [...bills.values()].reverse();
}

export interface PondUse {
  pondId: string;
  productId: string;
  quantity: number;
  costPaise: number;
  /** Some of it was used without a purchase entered. */
  incomplete: boolean;
}

/** Stock used on each pond, by product, optionally only on or after a date. */
export function pondUse(data: Dataset, stock: StockBook, from = ''): PondUse[] {
  const rows = new Map<string, PondUse>();
  for (const r of data.activeRecords) {
    const use = stock.uses.get(r.id);
    if (!use || r.localDate < from) continue;
    const pondId = data.find('crop', r.cropId)?.pondId;
    if (!pondId) continue;
    const productId = str(r, 'productId');
    const key = `${pondId}/${productId}`;
    const row = rows.get(key) ?? { pondId, productId, quantity: 0, costPaise: 0, incomplete: false };
    row.quantity += (r.data.quantityG ?? r.data.quantity) as number;
    row.costPaise += use.costPaise;
    row.incomplete ||= use.shortQuantity > 0;
    rows.set(key, row);
  }
  return [...rows.values()];
}

/**
 * Purchases whose batch has expired or expires within `days`. How much of a batch is left is not tracked,
 * so a listed batch may already be used up.
 */
export function expiringPurchases(data: Dataset, today: string, days = 90) {
  const until = addDays(today, days);
  return data.activeRecords
    .filter((r) => r.type === 'receipt' && typeof r.data.expiryDate === 'string' && str(r, 'expiryDate') <= until)
    .map((r) => ({
      id: r.id,
      farmId: r.farmId!,
      productId: str(r, 'productId'),
      batchNo: (r.data.batchNo as string | undefined) ?? null,
      expiryDate: str(r, 'expiryDate'),
      quantity: num(r, 'quantity'),
      expired: str(r, 'expiryDate') < today,
    }))
    .sort((a, b) => byText(a.expiryDate, b.expiryDate));
}
