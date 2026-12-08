/**
 * Raises and clears the stored water alerts. The rules for what is out of range are the shared ones
 * (`@aquaflow/farm`), so the server, the website and the phone cannot disagree.
 */
import { Change, Dataset, waterAlerts, WaterAlert } from '@aquaflow/farm';
import { Prisma } from '@prisma/client';
import { accessOf } from '../../shared/access';
import { logChange } from '../../shared/change-log';
import { fromDate, OpContext } from '../../shared/operation';
import { toWire } from '../sync/wire';

/** Farms are in India; readings carry the farm's calendar date. */
const farmToday = () => new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
/** A date before any reading, to ask for the latest reading of each kind however old. */
const EVER = '0001-01-02';

const NAMES: Record<string, [string, string]> = {
  doMgL: ['dissolved oxygen', ' mg/L'],
  ph: ['pH', ''],
  tempC: ['water temperature', ' °C'],
  salinityPpt: ['salinity', ' ppt'],
  ammoniaMgL: ['ammonia', ' mg/L'],
  nitriteMgL: ['nitrite', ' mg/L'],
  alkalinityMgL: ['alkalinity', ' mg/L'],
  transparencyCm: ['transparency', ' cm'],
};

export function alertMessage(pond: string, a: WaterAlert): string {
  const [name, unit] = NAMES[a.parameter] ?? [a.parameter, ''];
  const what =
    a.breach === 'swing'
      ? `${name} changed by ${a.value} in one day (limit ${a.limit})`
      : `${name} ${a.value}${unit}, ${a.breach === 'low' ? 'below' : 'above'} the safe limit ${a.limit}`;
  return `${a.severity === 'critical' ? 'URGENT. ' : ''}AquaFlow, ${pond}: ${what}.`;
}

const key = (a: { parameter: string; breach: string }) => `${a.parameter}:${a.breach}`;

/** The crop and what the rules need to read it. */
async function dataOf(tx: Prisma.TransactionClient, crop: { id: string; pondId: string }, farmId: string) {
  const records = await tx.factRecord.findMany({
    where: { cropId: crop.id, type: 'water', status: 'active' },
    select: { id: true },
  });
  const ids: Record<string, string[]> = {
    pond: [crop.pondId],
    crop: [crop.id],
    settings: [farmId],
    record: records.map((r) => r.id),
  };
  const rows = await toWire(tx, (entity) => ids[entity] ?? []);
  return new Dataset(
    [...rows].map(([k, data]) => ({ entity: k.slice(0, k.indexOf(':')), data }) as unknown as Change),
  );
}

/** Brings the stored alerts of a crop up to date after anything that can change them. */
export async function refreshAlerts(context: OpContext, cropId: string): Promise<void> {
  const { tx, tenantId } = context;
  const crop = await tx.crop.findUnique({ where: { id: cropId } });
  if (!crop) return;
  const pond = await tx.pond.findUniqueOrThrow({ where: { id: crop.pondId } });
  const data = crop.status === 'closed' ? null : await dataOf(tx, crop, pond.farmId);
  const recent = data ? waterAlerts(data, farmToday()) : [];
  // An old bad reading raises nothing, but an alert stays open until a newer reading is within range.
  const latest = data ? waterAlerts(data, EVER) : [];

  const open = await tx.alert.findMany({ where: { cropId, clearedAt: null } });
  for (const row of open) {
    const still = (row.breach === 'swing' ? recent : latest).some((a) => key(a) === key(row));
    if (still) continue;
    await tx.alert.update({ where: { id: row.id }, data: { clearedAt: new Date() } });
    await logChange(tx, tenantId, 'alert', row.id);
  }

  for (const found of recent) {
    const row = open.find((r) => key(r) === key(found));
    const now = {
      severity: found.severity,
      value: found.value,
      limitValue: found.limit,
      localDate: new Date(`${found.date}T00:00:00Z`),
    };
    if (!row) {
      const created = await tx.alert.create({
        data: { tenantId, pondId: pond.id, cropId, parameter: found.parameter, breach: found.breach, ...now },
      });
      await logChange(tx, tenantId, 'alert', created.id);
      await queue(context, created.id, pond, found);
      continue;
    }
    // Worse than before, or bad again on a later day: whoever acknowledged it has not seen this.
    const again =
      (found.severity === 'critical' && row.severity !== 'critical') || found.date > fromDate(row.localDate)!;
    const changed = again || row.severity !== found.severity || row.value !== found.value || row.limitValue !== found.limit;
    if (!changed) continue;
    await tx.alert.update({ where: { id: row.id }, data: { ...now, ...(again ? { ackedAt: null, ackedBy: null } : {}) } });
    await logChange(tx, tenantId, 'alert', row.id);
    if (again) await queue(context, row.id, pond, found);
  }
}

/**
 * One message for each person who works at the pond and should hear of it: everyone for a critical
 * reading, those who check entries for a warning. Whoever just made the entry already knows.
 */
async function queue(
  { tx, tenantId, userId }: OpContext,
  alertId: string,
  pond: { id: string; farmId: string; name: string },
  found: WaterAlert,
) {
  const members = await tx.membership.findMany({ where: { revokedAt: null, userId: { not: userId } } });
  for (const m of members) {
    const access = await accessOf(tx, tenantId, m.id, m.roleKey);
    if (!access.permissions.includes('entry.create') || !access.scope.pond(pond.id, pond.farmId)) continue;
    if (found.severity !== 'critical' && !access.permissions.includes('entry.correct')) continue;
    await tx.notification.create({
      data: { tenantId, alertId, userId: m.userId, channel: 'whatsapp', message: alertMessage(pond.name, found) },
    });
  }
}

/** After the safe ranges of a farm change. */
export async function refreshFarmAlerts(context: OpContext, farmId: string): Promise<void> {
  const ponds = await context.tx.pond.findMany({ where: { farmId, deletedAt: null }, select: { id: true } });
  const crops = await context.tx.crop.findMany({
    where: { pondId: { in: ponds.map((p) => p.id) }, status: { not: 'closed' }, deletedAt: null },
    select: { id: true },
  });
  for (const crop of crops) await refreshAlerts(context, crop.id);
}
