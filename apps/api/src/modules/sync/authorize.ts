/**
 * May this person send this operation? One place, so that it can be read as a whole. The handlers check
 * that the things named exist; this checks the permission and that they lie inside the person's scope.
 */
import { Prisma } from '@prisma/client';
import { Access, Permission } from '../../shared/access';
import { hasPrice, sharesOf } from '../finance/money.ops';

type Body = Record<string, unknown>;

/** Where an operation lands. `unknown` is for ids that do not exist. */
type Target = { pondId: string; farmId: string } | { farmId: string } | 'company' | 'anywhere' | 'unknown';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const id = (value: unknown) => (typeof value === 'string' && UUID.test(value) ? value : null);

async function atPond(tx: Prisma.TransactionClient, pondId: string | null): Promise<Target> {
  const pond = pondId ? await tx.pond.findUnique({ where: { id: pondId } }) : null;
  return pond ? { pondId: pond.id, farmId: pond.farmId } : 'unknown';
}

async function atCrop(tx: Prisma.TransactionClient, cropId: string | null): Promise<Target> {
  const crop = cropId ? await tx.crop.findUnique({ where: { id: cropId } }) : null;
  return crop ? atPond(tx, crop.pondId) : 'unknown';
}

const atFarm = (farmId: string | null): Target => (farmId ? { farmId } : 'unknown');

/** Which permissions a new daily or stock entry needs depends on what it is. */
function toRecord(type: unknown): Permission {
  if (type === 'receipt' || type === 'issue' || type === 'count') return 'stock.manage';
  // A final harvest closes the crop; a survival figure overrides the recorded deaths.
  if (type === 'harvest') return 'crop.manage';
  if (type === 'survival') return 'entry.correct';
  // A clear report ends a residue warning, so it is not left to every worker.
  if (type === 'lab') return 'lab.add';
  return 'entry.create';
}

/** What the phone reminds at until a farm's settings are saved. */
const DEFAULT_REMINDER = '18:00';

interface Need {
  permissions: Permission[];
  target: Target;
}

async function needOf(tx: Prisma.TransactionClient, userId: string, op: string, data: Body): Promise<Need | null> {
  const need = (target: Target, ...permissions: Permission[]): Need => ({ target, permissions });
  switch (op) {
    case 'farm.create':
      return need('company', 'farm.manage');
    case 'farm.update':
      return need(atFarm(id(data.id)), 'farm.manage');
    case 'pond.update': {
      const at = await atPond(tx, id(data.id));
      // Changing a pond is the farm's set-up, as adding one is.
      return need(typeof at === 'object' ? { farmId: at.farmId } : at, 'farm.manage');
    }
    case 'pond.create':
      return need(atFarm(id(data.farmId)), 'farm.manage');
    case 'settings.save': {
      const farmId = id(data.farmId);
      const needs = need(atFarm(farmId), 'limits.manage');
      // The reminder time is part of the farm's set-up, not of its water limits.
      const saved = farmId ? await tx.farmSettings.findFirst({ where: { farmId } }) : null;
      const before = saved ? ((saved.data as { reminderTime?: string | null }).reminderTime ?? null) : DEFAULT_REMINDER;
      if ((data.reminderTime ?? null) !== before) needs.permissions.push('farm.manage');
      return needs;
    }
    case 'crop.start':
      return need(await atPond(tx, id(data.pondId)), 'crop.manage');
    case 'crop.stock':
    case 'crop.close':
    case 'crop.recost':
      return need(await atCrop(tx, id(data.cropId)), 'crop.manage');
    // Changing what was already closed and counted is the owner's alone.
    case 'crop.reopen':
      return need(await atCrop(tx, id(data.cropId)), 'crop.manage', 'company.manage');
    case 'record.create': {
      const target = data.cropId ? await atCrop(tx, id(data.cropId)) : atFarm(id(data.farmId));
      const needs = need(target, toRecord(data.type));
      if (data.money !== undefined) needs.permissions.push('money.edit');
      // Replacing what someone else entered is a supervisor's correction (OPS-13).
      const old = id(data.supersedesId);
      const replaced = old ? await tx.factRecord.findUnique({ where: { id: old } }) : null;
      if (replaced && replaced.createdBy !== userId) needs.permissions.push('entry.correct');
      // Replacing a priced entry takes its price out of the accounts.
      if (replaced && (await hasPrice(tx, replaced.id))) needs.permissions.push('money.edit');
      return needs;
    }
    case 'record.void':
    case 'record.accept': {
      const key = id(data.id);
      const row = key ? await tx.factRecord.findUnique({ where: { id: key } }) : null;
      if (!row) return need('unknown', 'entry.correct');
      const target = row.cropId ? await atCrop(tx, row.cropId) : atFarm(row.farmId);
      const needs = need(target, 'entry.correct', toRecord(row.type));
      // Its price goes with it.
      if (row.type === 'harvest' || row.type === 'receipt') needs.permissions.push('money.edit');
      return needs;
    }
    case 'plan.save':
      return need(await atPond(tx, id(data.pondId)), 'task.manage');
    case 'plan.remove': {
      const key = id(data.id);
      const row = key ? await tx.plan.findUnique({ where: { id: key } }) : null;
      return need(await atPond(tx, row?.pondId ?? null), 'task.manage');
    }
    case 'record.verify':
    case 'record.reject': {
      const key = id(data.id);
      const row = key ? await tx.factRecord.findUnique({ where: { id: key } }) : null;
      return need(await atCrop(tx, row?.cropId ?? null), 'entry.correct');
    }
    case 'alert.ack': {
      const key = id(data.id);
      const row = key ? await tx.alert.findUnique({ where: { id: key } }) : null;
      return need(await atPond(tx, row?.pondId ?? null), 'entry.create');
    }
    case 'visit.plan':
      return need(await atPond(tx, id(data.pondId)), 'visit.manage');
    case 'visit.done':
    case 'visit.extend':
    case 'visit.close': {
      const key = id(data.id);
      const row = key ? await tx.visitPlan.findUnique({ where: { id: key } }) : null;
      // Whoever was sent writes down what they found; the plan itself stays with those who plan.
      const own = op === 'visit.done' && row?.personId === userId;
      return need(await atPond(tx, row?.pondId ?? null), own ? 'entry.create' : 'visit.manage');
    }
    case 'money.create':
      return need(data.cropId ? await atCrop(tx, id(data.cropId)) : 'company', 'money.edit');
    case 'money.price': {
      const key = id(data.recordId);
      const row = key ? await tx.factRecord.findUnique({ where: { id: key } }) : null;
      return need(atFarm(row?.farmId ?? null), 'money.edit');
    }
    case 'money.split':
      return need(atFarm(id(data.farmId)), 'money.edit');
    case 'money.unsplit': {
      const key = id(data.id);
      const share = key ? (await sharesOf(tx, key))[0] : undefined;
      const at = share ? await atCrop(tx, share.cropId) : 'unknown';
      // The bill is the whole farm's, not one pond's.
      return need(typeof at === 'object' ? { farmId: at.farmId } : at, 'money.edit');
    }
    case 'money.buyer':
    case 'money.void':
    case 'money.accept': {
      const key = id(data.id);
      const row = key ? await tx.moneyRecord.findUnique({ where: { id: key } }) : null;
      if (!row) return need('unknown', 'money.edit');
      return need(row.cropId ? await atCrop(tx, row.cropId) : 'company', 'money.edit');
    }
    case 'product.create':
    case 'product.update':
      return need('anywhere', 'stock.manage');
    case 'dealer.create':
    case 'party.create':
    case 'party.update':
    case 'party.hide':
    case 'party.show':
      return need('company', 'money.edit');
    default:
      return null;
  }
}

/** Null for an operation that does not exist; otherwise whether it is allowed. */
export async function allowed(
  tx: Prisma.TransactionClient,
  access: Access,
  userId: string,
  op: string,
  data: unknown,
): Promise<boolean | null> {
  const need = await needOf(tx, userId, op, (typeof data === 'object' && data !== null ? data : {}) as Body);
  if (!need) return null;
  if (!need.permissions.every((p) => access.permissions.includes(p))) return false;
  const { target } = need;
  if (access.scope.company || target === 'anywhere') return true;
  if (target === 'company' || target === 'unknown') return false;
  return 'pondId' in target ? access.scope.pond(target.pondId, target.farmId) : access.scope.wholeFarm(target.farmId);
}
