import { fifo } from '@aquaflow/calc';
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
    const receipts = await tx.factRecord.findMany({ where: { farmId: pond.farmId, type: 'receipt', status: 'active' } });
    const uses = await tx.factRecord.findMany({
      where: { cropId: { in: crops.map((c) => c.id) }, status: 'active', type: { in: USES } },
    });
    const prices = await tx.moneyRecord.findMany({
      where: { recordId: { in: receipts.map((r) => r.id) }, type: 'purchase', status: 'active' },
    });
    const price = new Map(prices.map((m) => [m.recordId, body(m).totalPaise ?? 0]));

    for (const productId of products) {
      const of = (rows: Row[]) => rows.filter((r) => body(r).productId === productId).sort(oldestFirst);
      const batches = of(receipts).map((r): [number, number] => [body(r).quantity!, price.get(r.id) ?? 0]);
      const used = of(uses);
      const quantities = used.map((r) => body(r).quantityG ?? body(r).quantity!);
      const result = fifo(batches, quantities);
      // Priced at one paisa a unit, the same walk counts what came from deliveries with no price.
      const waiting = fifo(
        of(receipts).map((r): [number, number] => [body(r).quantity!, price.has(r.id) ? 0 : body(r).quantity!]),
        quantities,
      );
      used.forEach((r, i) => {
        if (r.cropId === cropId) frozen[r.id] = [result.costs[i]!, result.short[i]! + waiting.costs[i]!];
      });
    }
  }
  await tx.crop.update({ where: { id: cropId }, data: { frozenStock: frozen } });
  await logChange(tx, tenantId, 'crop', cropId);
}
