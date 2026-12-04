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

export interface StockBook {
  lines: StockLine[];
  /** By the id of the record that used the stock. A closed crop's uses keep the cost it closed with. */
  uses: Map<string, StockUse>;
  /** The same, worked out from today's bills. */
  live: Map<string, StockUse>;
}

/** Mirrors apps/mobile/lib/features/farm/domain/stock.dart: first in, first out. */
export function stockBook(data: Dataset): StockBook {
  const price = new Map<string, number>();
  for (const m of data.activeMoney) {
    if (m.type === 'purchase' && m.recordId) price.set(m.recordId, num(m, 'totalPaise'));
  }
  const keys = new Map<string, { farmId: string; productId: string }>();
  const batches = new Map<string, [number, number][]>();
  const used = new Map<string, { id: string; quantity: number }[]>();
  const unpriced = new Map<string, [number, number][]>();
  const push = <T>(map: Map<string, T[]>, key: string, value: T) => {
    const list = map.get(key);
    if (list) list.push(value);
    else map.set(key, [value]);
  };

  // Oldest first, which is the order both lists must be in.
  for (const r of data.activeRecords) {
    const productId = str(r, 'productId');
    if (!productId) continue;
    const quantity = (r.data.quantityG ?? r.data.quantity) as number;
    const farmId =
      r.type === 'receipt' ? r.farmId : data.find('pond', data.find('crop', r.cropId)?.pondId)?.farmId;
    if (!farmId) continue;
    const key = `${farmId}/${productId}`;
    keys.set(key, { farmId, productId });
    if (r.type === 'receipt') {
      push(batches, key, [quantity, price.get(r.id) ?? 0] as [number, number]);
      push(unpriced, key, [quantity, price.has(r.id) ? 0 : quantity] as [number, number]);
    } else push(used, key, { id: r.id, quantity });
  }

  const lines: StockLine[] = [];
  const uses = new Map<string, StockUse>();
  for (const [key, ids] of keys) {
    const list = used.get(key) ?? [];
    const quantities = list.map((u) => u.quantity);
    const result = fifo(batches.get(key) ?? [], quantities);
    // Priced at one paisa a unit, the same walk counts what came from deliveries with no price.
    const waiting = fifo(unpriced.get(key) ?? [], quantities);
    list.forEach((u, i) =>
      uses.set(u.id, { costPaise: result.costs[i]!, shortQuantity: result.short[i]! + waiting.costs[i]! }),
    );
    lines.push({
      ...ids,
      quantity: result.leftQuantity,
      valuePaise: result.leftValue,
      shortQuantity: result.short.reduce((a, b) => a + b, 0),
    });
  }
  const live = new Map(uses);
  for (const crop of data.crops) {
    for (const [id, [costPaise, shortQuantity]] of Object.entries(crop.frozenStock ?? {})) {
      if (uses.has(id)) uses.set(id, { costPaise, shortQuantity });
    }
  }
  return { lines, uses, live };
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
