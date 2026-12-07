/** Money and stock read-outs (WEB-08, WEB-09). */
import { byText, Dataset, num, str } from './dataset';
import type { StockBook } from './stock';
import type { Money } from './types';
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
