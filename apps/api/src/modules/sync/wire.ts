import { Prisma } from '@prisma/client';
import { fromDate } from '../../shared/operation';

/** Loads rows and shapes them for the phone. Keys are "entity:id". */
export async function toWire(tx: Prisma.TransactionClient, ids: (entity: string) => string[]) {
  const rows = new Map<string, object>();
  const where = (entity: string) => ({ where: { id: { in: ids(entity) } } });

  for (const f of await tx.farm.findMany(where('farm'))) {
    rows.set(`farm:${f.id}`, { id: f.id, name: f.name, place: f.place, deleted: f.deletedAt !== null });
  }
  for (const p of await tx.pond.findMany(where('pond'))) {
    rows.set(`pond:${p.id}`, {
      id: p.id,
      farmId: p.farmId,
      name: p.name,
      areaM2: p.areaM2.toNumber(),
      depthM: p.depthM?.toNumber() ?? null,
      pondType: p.pondType,
      aeratorCount: p.aeratorCount,
      createdAt: p.createdAt.toISOString(),
      deleted: p.deletedAt !== null,
    });
  }
  for (const c of await tx.crop.findMany(where('crop'))) {
    rows.set(`crop:${c.id}`, {
      id: c.id,
      pondId: c.pondId,
      species: c.species,
      status: c.status,
      startDate: fromDate(c.startDate),
      stockingDate: fromDate(c.stockingDate),
      plCount: c.plCount,
      hatchery: c.hatchery,
      frozenStock: c.frozenStock,
    });
  }
  const fact = (r: {
    id: string;
    cropId: string | null;
    type: string;
    localDate: Date;
    data: Prisma.JsonValue;
    occurredAt: Date;
    supersedesId: string | null;
    status: string;
    reviewReason: string | null;
  }) => ({
    id: r.id,
    cropId: r.cropId,
    type: r.type,
    localDate: fromDate(r.localDate),
    data: r.data,
    occurredAt: r.occurredAt.toISOString(),
    supersedesId: r.supersedesId,
    status: r.status,
    reviewReason: r.reviewReason,
  });
  for (const r of await tx.factRecord.findMany(where('record'))) {
    rows.set(`record:${r.id}`, {
      ...fact(r),
      farmId: r.farmId,
      createdBy: r.createdBy,
      verifiedAt: r.verifiedAt?.toISOString() ?? null,
    });
  }
  for (const p of await tx.plan.findMany(where('plan'))) {
    rows.set(`plan:${p.id}`, {
      id: p.id,
      pondId: p.pondId,
      type: p.type,
      slot: p.slot,
      time: p.dueTime,
      graceMinutes: p.graceMinutes,
      needsCheck: p.needsCheck,
      deleted: !p.active,
    });
  }
  for (const p of await tx.product.findMany(where('product'))) {
    rows.set(`product:${p.id}`, { id: p.id, name: p.name, type: p.type, unit: p.unit });
  }
  for (const d of await tx.dealer.findMany(where('dealer'))) {
    rows.set(`dealer:${d.id}`, { id: d.id, name: d.name, mobile: d.mobile });
  }
  // Settings are identified by their farm.
  for (const s of await tx.farmSettings.findMany({ where: { farmId: { in: ids('settings') } } })) {
    rows.set(`settings:${s.farmId}`, { id: s.farmId, farmId: s.farmId, ...(s.data as object) });
  }
  for (const r of await tx.moneyRecord.findMany(where('money'))) {
    rows.set(`money:${r.id}`, { ...fact(r), recordId: r.recordId });
  }
  return rows;
}
