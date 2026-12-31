import { Prisma } from '@prisma/client';
import { fromDate } from '../../shared/operation';

/**
 * Who made an entry, as colleagues may see it: the name if one is known, else the role with the last four digits of the
 * number. The whole number stays with those who manage staff. Someone since removed is still named.
 */
async function authors(tx: Prisma.TransactionClient, ids: string[]) {
  const userId = { in: [...new Set(ids)] };
  const members = await tx.membership.findMany({ where: { userId }, select: { userId: true, roleKey: true } });
  const users = await tx.user.findMany({ where: { id: userId }, select: { id: true, name: true, mobile: true } });
  return new Map(
    users.map((u) => [
      u.id,
      { name: u.name, role: members.find((m) => m.userId === u.id)?.roleKey ?? null, ref: u.mobile.slice(-4) },
    ]),
  );
}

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
  const records = await tx.factRecord.findMany(where('record'));
  const moneyRows = await tx.moneyRecord.findMany(where('money'));
  const visitPlans = await tx.visitPlan.findMany(where('visit'));
  const visits = await tx.visit.findMany({
    where: { planId: { in: visitPlans.map((p) => p.id) } },
    orderBy: { visitDate: 'asc' },
  });
  const authorOf = await authors(tx, [
    ...[...records, ...moneyRows].map((r) => r.createdBy),
    ...visitPlans.flatMap((p) => [p.personId, p.createdBy]),
    ...visits.map((v) => v.doneBy),
  ]);
  const fact = (r: {
    createdBy: string;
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
    author: authorOf.get(r.createdBy) ?? null,
  });
  for (const r of records) {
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
    rows.set(`product:${p.id}`, { id: p.id, name: p.name, type: p.type, unit: p.unit, minQuantity: p.minQuantity, ingredients: p.ingredients });
  }
  for (const a of await tx.alert.findMany(where('alert'))) {
    rows.set(`alert:${a.id}`, {
      id: a.id,
      pondId: a.pondId,
      cropId: a.cropId,
      parameter: a.parameter,
      breach: a.breach,
      severity: a.severity,
      value: a.value,
      limit: a.limitValue,
      date: fromDate(a.localDate),
      raisedAt: a.raisedAt.toISOString(),
      clearedAt: a.clearedAt?.toISOString() ?? null,
      ackedAt: a.ackedAt?.toISOString() ?? null,
      ackedBy: a.ackedBy,
    });
  }
  for (const p of visitPlans) {
    rows.set(`visit:${p.id}`, {
      id: p.id,
      pondId: p.pondId,
      alertId: p.alertId,
      reason: p.reason,
      personId: p.personId,
      person: authorOf.get(p.personId) ?? null,
      startDate: fromDate(p.startDate),
      days: p.days,
      every: p.everyDays,
      status: p.status,
      closedOn: fromDate(p.closedOn),
      author: authorOf.get(p.createdBy) ?? null,
      done: visits
        .filter((v) => v.planId === p.id)
        .map((v) => ({
          date: fromDate(v.visitDate),
          found: v.found,
          advice: v.advice,
          doneAt: v.doneAt.toISOString(),
          doneBy: v.doneBy,
          author: authorOf.get(v.doneBy) ?? null,
        })),
    });
  }
  // Older changes were logged as 'dealer'; both names lead to the same table.
  const partyIds = [...new Set([...ids('party'), ...ids('dealer')])];
  for (const p of await tx.party.findMany({ where: { id: { in: partyIds } } })) {
    rows.set(`party:${p.id}`, {
      id: p.id,
      kind: p.kind,
      name: p.name,
      mobile: p.mobile,
      village: p.village,
      gstin: p.gstin,
      openingBalancePaise: Number(p.openingBalancePaise),
      creditLimitPaise: p.creditLimitPaise === null ? null : Number(p.creditLimitPaise),
      hidden: p.hiddenAt !== null,
    });
    // The phone and website that know only dealers keep reading this.
    if (p.kind === 'dealer' || p.kind === 'supplier') {
      rows.set(`dealer:${p.id}`, { id: p.id, name: p.name, mobile: p.mobile, hidden: p.hiddenAt !== null });
    }
  }
  // Settings are identified by their farm.
  for (const s of await tx.farmSettings.findMany({ where: { farmId: { in: ids('settings') } } })) {
    rows.set(`settings:${s.farmId}`, { id: s.farmId, farmId: s.farmId, ...(s.data as object) });
  }
  for (const r of moneyRows) {
    rows.set(`money:${r.id}`, { ...fact(r), recordId: r.recordId });
  }
  return rows;
}
