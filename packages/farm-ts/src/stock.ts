import { fifo } from '@aquaflow/calc';
import { Dataset, num, str } from './dataset';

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
    if (r.type === 'receipt') push(batches, key, [quantity, price.get(r.id) ?? 0] as [number, number]);
    else push(used, key, { id: r.id, quantity });
  }

  const lines: StockLine[] = [];
  const uses = new Map<string, StockUse>();
  for (const [key, ids] of keys) {
    const list = used.get(key) ?? [];
    const result = fifo(batches.get(key) ?? [], list.map((u) => u.quantity));
    list.forEach((u, i) => uses.set(u.id, { costPaise: result.costs[i]!, shortQuantity: result.short[i]! }));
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
