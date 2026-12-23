import { fifo } from '@aquaflow/calc';
import { Dataset, num, str } from './dataset';
import type { Fact } from './types';

/** What one farm's store holds of one product. Quantities are thousandths of the product's unit. */
export interface StockLine {
  farmId: string;
  productId: string;
  quantity: number;
  valuePaise: number;
  /** Used beyond what was ever bought; it has no cost until the bill is entered. */
  shortQuantity: number;
}

/** The cost of one use of stock. */
export interface StockUse {
  costPaise: number;
  /** Quantity with no cost yet: never bought, or from a delivery still waiting for its price. */
  shortQuantity: number;
}

/** What a count of the store changed. Its loss belongs to the farm, not to any crop. */
export interface CountResult {
  /** Counted less what the entries said: below zero, stock was missing. */
  difference: number;
  /** What the missing stock had cost. */
  lossPaise: number;
}

export interface StockBook {
  lines: StockLine[];
  /** By the id of the record that used the stock. A closed crop's uses keep the cost it closed with. */
  uses: Map<string, StockUse>;
  /** The same, worked out from today's bills. */
  live: Map<string, StockUse>;
  /** By the id of the count. */
  counts: Map<string, CountResult>;
}

/** Something that happened to one product in one store. `paise` is null for a delivery with no price yet. */
export type StockMove =
  | { id: string; kind: 'in'; quantity: number; paise: number | null }
  | { id: string; kind: 'out' | 'count'; quantity: number };

/**
 * One product in one store, first in, first out. Moves are oldest first. After a count the store holds what
 * was counted, so an entry for an earlier day that arrives late changes the difference, not the stock.
 * Missing stock leaves like any use. Extra stock has no bill, so using it is flagged as having no cost.
 */
export function storeWalk(moves: readonly StockMove[]) {
  const batches: [number, number][] = [];
  // Priced at one paisa a unit, the same walk counts what came from deliveries with no price.
  const unpriced: [number, number][] = [];
  const out: { id: string; quantity: number; count: boolean }[] = [];
  const counts = new Map<string, CountResult>();
  const arrive = (quantity: number, paise: number | null) => {
    batches.push([quantity, paise ?? 0]);
    unpriced.push([quantity, paise === null ? quantity : 0]);
  };
  let balance = 0;
  for (const m of moves) {
    if (m.kind === 'in') {
      arrive(m.quantity, m.paise);
      balance += m.quantity;
    } else if (m.kind === 'out') {
      out.push({ id: m.id, quantity: m.quantity, count: false });
      balance -= m.quantity;
    } else {
      const difference = m.quantity - balance;
      if (difference > 0) arrive(difference, null);
      if (difference < 0) out.push({ id: m.id, quantity: -difference, count: true });
      counts.set(m.id, { difference, lossPaise: 0 });
      balance = m.quantity;
    }
  }
  const quantities = out.map((o) => o.quantity);
  const result = fifo(batches, quantities);
  const waiting = fifo(unpriced, quantities);
  const uses = new Map<string, StockUse>();
  out.forEach((o, i) => {
    if (o.count) counts.get(o.id)!.lossPaise = result.costs[i]!;
    else uses.set(o.id, { costPaise: result.costs[i]!, shortQuantity: result.short[i]! + waiting.costs[i]! });
  });
  return {
    uses,
    counts,
    quantity: result.leftQuantity,
    valuePaise: result.leftValue,
    shortQuantity: result.short.reduce((a, b) => a + b, 0),
  };
}

/** Mirrors apps/mobile/lib/features/farm/domain/stock.dart. */
export function stockBook(data: Dataset): StockBook {
  const price = new Map<string, number>();
  for (const m of data.activeMoney) {
    if (m.type === 'purchase' && m.recordId) price.set(m.recordId, num(m, 'totalPaise'));
  }
  const stores = new Map<string, { farmId: string; productId: string; moves: StockMove[] }>();
  // Oldest first, which is the order the walk needs.
  for (const r of data.activeRecords) {
    const productId = str(r, 'productId');
    if (!productId) continue;
    const quantity = (r.data.quantityG ?? r.data.quantity) as number;
    const farmId = r.farmId ?? data.find('pond', data.find('crop', r.cropId)?.pondId)?.farmId;
    if (!farmId) continue;
    const key = `${farmId}/${productId}`;
    const store = stores.get(key) ?? { farmId, productId, moves: [] };
    stores.set(key, store);
    if (r.type === 'receipt') store.moves.push({ id: r.id, kind: 'in', quantity, paise: price.get(r.id) ?? null });
    else store.moves.push({ id: r.id, kind: r.type === 'count' ? 'count' : 'out', quantity });
  }

  const lines: StockLine[] = [];
  const uses = new Map<string, StockUse>();
  const counts = new Map<string, CountResult>();
  for (const { farmId, productId, moves } of stores.values()) {
    const walk = storeWalk(moves);
    for (const [id, use] of walk.uses) uses.set(id, use);
    for (const [id, count] of walk.counts) counts.set(id, count);
    lines.push({ farmId, productId, quantity: walk.quantity, valuePaise: walk.valuePaise, shortQuantity: walk.shortQuantity });
  }
  const live = new Map(uses);
  for (const crop of data.crops) {
    for (const [id, [costPaise, shortQuantity]] of Object.entries(crop.frozenStock ?? {})) {
      if (uses.has(id)) uses.set(id, { costPaise, shortQuantity });
    }
  }
  return { lines, uses, live, counts };
}

/** Feed that lasts fewer days than this is low. */
export const LOW_FEED_DAYS = 5;
/** How many days, up to yesterday, show how fast feed goes. */
const PACE_DAYS = 7;

/**
 * Whole days the feed in a store lasts at the pace of the last week, for crops still open. Null for other
 * products, and when none was used in that week. Today is left out because it is not over.
 */
export function feedDaysLeft(data: Dataset, line: StockLine, today: string): number | null {
  if (data.find('product', line.productId)?.type !== 'feed') return null;
  const at = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;
  let used = 0;
  let days = 0;
  for (const r of data.activeRecords) {
    const ago = at(today) - at(r.localDate);
    if (ago < 1 || ago > PACE_DAYS || !r.cropId || r.data.productId !== line.productId) continue;
    const crop = data.find('crop', r.cropId);
    if (crop?.status === 'closed' || data.find('pond', crop?.pondId)?.farmId !== line.farmId) continue;
    used += (r.data.quantityG ?? r.data.quantity) as number;
    days = Math.max(days, ago);
  }
  return used > 0 ? Math.floor((line.quantity * days) / used) : null;
}

export interface LowStock {
  farmId: string;
  productId: string;
  quantity: number;
  daysLeft: number | null;
  /** Set when the stock is at or below the lowest amount chosen for the product. */
  minQuantity: number | null;
}

/**
 * Stock to buy again (INV-05): at or below the lowest amount set for the product, or feed for only a few
 * days. Stock used beyond what was bought is left out, because what is really there is not known.
 */
export function lowStock(data: Dataset, stock: StockBook, today: string, farmId = ''): LowStock[] {
  return stock.lines.flatMap((l) => {
    if ((farmId && l.farmId !== farmId) || l.shortQuantity > 0) return [];
    const min = data.find('product', l.productId)?.minQuantity;
    const daysLeft = feedDaysLeft(data, l, today);
    const below = typeof min === 'number' && l.quantity <= min;
    if (!below && !(daysLeft !== null && daysLeft < LOW_FEED_DAYS)) return [];
    return [{ farmId: l.farmId, productId: l.productId, quantity: l.quantity, daysLeft, minQuantity: below ? min : null }];
  });
}

/**
 * Counted deliveries still waiting for their price. Only meaningful to someone who is sent money rows:
 * to anyone else every delivery looks unpriced.
 */
export function unpricedDeliveries(data: Dataset): Fact[] {
  const priced = new Set([...data.activeMoney, ...data.heldMoney].map((m) => m.recordId));
  return data.activeRecords.filter((r) => r.type === 'receipt' && !priced.has(r.id));
}

/**
 * The first day a harvest is free of every medicine's withdrawal period, or null when none applies (OPS-08).
 * Mirrors withdrawalEnds in the phone's repository.
 */
export function withdrawalEnds(data: Dataset, cropId: string): string | null {
  let end: string | null = null;
  for (const r of data.activeRecords) {
    if (r.type !== 'treatment' || r.cropId !== cropId) continue;
    const days = num(r, 'withdrawalDays');
    if (!days) continue;
    const free = new Date(Date.parse(`${r.localDate}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
    if (!end || free > end) end = free;
  }
  return end;
}
