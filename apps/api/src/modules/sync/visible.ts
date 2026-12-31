/**
 * What of the changed rows a person may receive. Hiding on screen is not enough: what a phone must not
 * show is never sent to it (G-16).
 */
import { Prisma } from '@prisma/client';
import { Access } from '../../shared/access';

type Row = Record<string, any>;

export async function visibleRows(
  tx: Prisma.TransactionClient,
  access: Access,
  userId: string,
  rows: Map<string, object>,
): Promise<Map<string, object>> {
  const money = access.permissions.includes('money.view');
  const { scope } = access;
  const visits = access.permissions.includes('visit.manage');
  if (scope.company && money && visits) return rows;

  const ponds = new Map((await tx.pond.findMany({ select: { id: true, farmId: true } })).map((p) => [p.id, p.farmId]));
  const pondOfCrop = new Map((await tx.crop.findMany({ select: { id: true, pondId: true } })).map((c) => [c.id, c.pondId]));
  const pond = (pondId: string | undefined) => {
    const farmId = pondId ? ponds.get(pondId) : undefined;
    return farmId !== undefined && scope.pond(pondId!, farmId);
  };
  // A farm is named to anyone who works at one of its ponds.
  const farm = (farmId: string) =>
    scope.wholeFarm(farmId) || [...ponds].some(([pondId, f]) => f === farmId && scope.pond(pondId, f));

  const priced = [...rows].flatMap(([key, r]) => (key.startsWith('money:') ? [(r as Row).recordId].filter(Boolean) : []));
  const farmOfRecord = new Map(
    (await tx.factRecord.findMany({ where: { id: { in: priced } }, select: { id: true, farmId: true } })).map((r) => [
      r.id,
      r.farmId,
    ]),
  );

  const may = (entity: string, r: Row): boolean => {
    switch (entity) {
      case 'farm':
        return farm(r.id);
      case 'settings':
        return farm(r.farmId);
      case 'pond':
        return pond(r.id);
      case 'plan':
      case 'alert':
        return pond(r.pondId);
      case 'crop':
        return pond(r.pondId);
      case 'visit':
        return (visits || r.personId === userId) && pond(r.pondId);
      case 'record':
        // Without a crop it is a purchase into the farm's store.
        return r.cropId ? pond(pondOfCrop.get(r.cropId)) : scope.wholeFarm(r.farmId);
      case 'money': {
        if (!money) return false;
        if (r.cropId) return pond(pondOfCrop.get(r.cropId));
        const farmId = r.recordId ? farmOfRecord.get(r.recordId) : null;
        return farmId ? scope.wholeFarm(farmId) : scope.company;
      }
      case 'dealer':
      case 'party':
        return money && scope.company;
      default:
        return true;
    }
  };

  const kept = new Map<string, object>();
  for (const [key, row] of rows) {
    const entity = key.slice(0, key.indexOf(':'));
    if (!may(entity, row as Row)) continue;
    // A closed crop carries its stock cost, which is money.
    kept.set(key, entity === 'crop' && !money ? { ...row, frozenStock: null } : row);
  }
  return kept;
}
