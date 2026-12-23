import { StockMove, storeWalk } from '@aquaflow/farm';
import { Prisma } from '@prisma/client';
import { logChange } from '../../shared/change-log';
import { OpContext } from '../../shared/operation';

const USES = ['feed', 'issue', 'treatment'];

interface Row {
  id: string;
  cropId: string | null;
  localDate: Date;
  occurredAt: Date;
  data: Prisma.JsonValue;
}

type Body = { productId?: string; quantity?: number; quantityG?: number; totalPaise?: number };

const body = (row: { data: Prisma.JsonValue }) => row.data as Body;

/** The same order the phone and web use: farm date, moment, id. */
const oldestFirst = (a: Row, b: Row) =>
  a.localDate.getTime() - b.localDate.getTime() ||
  a.occurredAt.getTime() - b.occurredAt.getTime() ||
  (a.id < b.id ? -1 : 1);

/**
 * Saves what the stock used on a crop costs now, first in, first out (ADR-016). A closed crop then keeps
 * these figures when bills are entered, corrected or removed later.
 */
export async function freezeStockCost({ tx, tenantId }: OpContext, cropId: string) {
  const crop = await tx.crop.findUniqueOrThrow({ where: { id: cropId } });
  const pond = await tx.pond.findUniqueOrThrow({ where: { id: crop.pondId } });
  const own = await tx.factRecord.findMany({ where: { cropId, status: 'active', type: { in: USES } } });
  const products = [...new Set(own.flatMap((r) => body(r).productId ?? []))];

  const frozen: Record<string, [number, number]> = {};
  if (products.length) {
    const ponds = await tx.pond.findMany({ where: { farmId: pond.farmId }, select: { id: true } });
    const crops = await tx.crop.findMany({ where: { pondId: { in: ponds.map((p) => p.id) } }, select: { id: true } });
    const stored = await tx.factRecord.findMany({
      where: { farmId: pond.farmId, type: { in: ['receipt', 'count'] }, status: 'active' },
    });
    const uses = await tx.factRecord.findMany({
      where: { cropId: { in: crops.map((c) => c.id) }, status: 'active', type: { in: USES } },
    });
    const prices = await tx.moneyRecord.findMany({
      where: { recordId: { in: stored.map((r) => r.id) }, type: 'purchase', status: 'active' },
    });
    const price = new Map(prices.map((m) => [m.recordId, body(m).totalPaise ?? 0]));

    for (const productId of products) {
      const rows = [...stored, ...uses].filter((r) => body(r).productId === productId).sort(oldestFirst);
      const moves = rows.map((r): StockMove => {
        const quantity = body(r).quantityG ?? body(r).quantity!;
        if (r.type === 'receipt') return { id: r.id, kind: 'in', quantity, paise: price.get(r.id) ?? null };
        return { id: r.id, kind: r.type === 'count' ? 'count' : 'out', quantity };
      });
      const costs = storeWalk(moves).uses;
      for (const r of rows) {
        const use = costs.get(r.id);
        if (use && r.cropId === cropId) frozen[r.id] = [use.costPaise, use.shortQuantity];
      }
    }
  }
  await tx.crop.update({ where: { id: cropId }, data: { frozenStock: frozen } });
  await logChange(tx, tenantId, 'crop', cropId);
}
