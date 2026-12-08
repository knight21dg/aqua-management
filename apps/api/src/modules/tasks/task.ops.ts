/** The daily schedule of a pond, and checking what was entered (spec section 5). */
import { IsBoolean, IsIn, IsInt, IsString, IsUUID, Length, Matches, Max, Min } from 'class-validator';
import { logChange } from '../../shared/change-log';
import { refreshAlerts } from '../alerts/alert.eval';
import { APPLIED, OpContext, Outcome, parse, Rejected } from '../../shared/operation';

/** What each kind of task can be asked for: a meal, a time of day, or once. */
const SLOTS: Record<string, RegExp> = {
  feed: /^[1-6]$/,
  check_tray: /^[1-6]$/,
  water: /^(morning|evening)$/,
  mortality: /^$/,
  sampling: /^$/,
};

class PlanSave {
  @IsUUID() id!: string;
  @IsUUID() pondId!: string;
  @IsIn(Object.keys(SLOTS)) type!: string;
  @IsString() @Length(0, 10) slot!: string;
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) time!: string;
  /** Minutes after the time before the task counts as late. */
  @IsInt() @Min(0) @Max(720) graceMinutes!: number;
  @IsBoolean() needsCheck!: boolean;
}

class Target {
  @IsUUID() id!: string;
}

class Rejection extends Target {
  @IsString() @Length(1, 200) @Matches(/\S/) reason!: string;
}

export async function planSave({ tx, tenantId, userId }: OpContext, payload: unknown): Promise<Outcome> {
  const d = parse(PlanSave, payload);
  if (!SLOTS[d.type]!.test(d.slot)) throw new Rejected('invalid', ['slot']);
  if (!(await tx.pond.findFirst({ where: { id: d.pondId, deletedAt: null } }))) throw new Rejected('unknown_pond');
  const old = await tx.plan.findUnique({ where: { id: d.id } });
  if (old && old.pondId !== d.pondId) throw new Rejected('id_conflict');
  const same = await tx.plan.findFirst({
    where: { pondId: d.pondId, type: d.type, slot: d.slot, active: true, NOT: { id: d.id } },
  });
  if (same) throw new Rejected('plan_exists');
  const data = { type: d.type, slot: d.slot, dueTime: d.time, graceMinutes: d.graceMinutes, needsCheck: d.needsCheck, active: true };
  await tx.plan.upsert({
    where: { id: d.id },
    create: { id: d.id, tenantId, pondId: d.pondId, createdBy: userId, ...data },
    update: data,
  });
  await logChange(tx, tenantId, 'plan', d.id);
  return APPLIED;
}

export async function planRemove({ tx, tenantId }: OpContext, payload: unknown): Promise<Outcome> {
  const { id } = parse(Target, payload);
  if (!(await tx.plan.findUnique({ where: { id } }))) throw new Rejected('unknown_plan');
  await tx.plan.update({ where: { id }, data: { active: false } });
  await logChange(tx, tenantId, 'plan', id);
  return APPLIED;
}

/** Only daily entries are checked; money and stock have their own rules. */
async function entry({ tx }: OpContext, id: string) {
  const row = await tx.factRecord.findUnique({ where: { id } });
  if (!row || !Object.hasOwn(SLOTS, row.type)) throw new Rejected('unknown_record');
  if (row.status !== 'active') throw new Rejected('not_active');
  const crop = await tx.crop.findUniqueOrThrow({ where: { id: row.cropId! } });
  if (crop.status === 'closed') throw new Rejected('crop_closed');
  return row;
}

export async function recordVerify(context: OpContext, payload: unknown): Promise<Outcome> {
  const { tx, tenantId, userId } = context;
  const row = await entry(context, parse(Target, payload).id);
  // A check by the person who made the entry checks nothing.
  if (row.createdBy === userId) throw new Rejected('own_entry');
  await tx.factRecord.update({ where: { id: row.id }, data: { verifiedBy: userId, verifiedAt: new Date() } });
  await logChange(tx, tenantId, 'record', row.id);
  return APPLIED;
}

/** The entry stops counting and its task opens again, with the reason shown to whoever made it. */
export async function recordReject(context: OpContext, payload: unknown): Promise<Outcome> {
  const { tx, tenantId } = context;
  const d = parse(Rejection, payload);
  const row = await entry(context, d.id);
  await tx.factRecord.update({
    where: { id: row.id },
    data: { status: 'void', reviewReason: `rejected: ${d.reason.trim()}`, verifiedBy: null, verifiedAt: null },
  });
  await logChange(tx, tenantId, 'record', row.id);
  if (row.type === 'water') await refreshAlerts(context, row.cropId!);
  return APPLIED;
}
