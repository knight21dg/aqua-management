/** Pond visits: who goes to which pond on which days, and what they found there. */
import { Prisma } from '@prisma/client';
import { visitDates } from '@aquaflow/farm';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Length, Matches, Max, Min } from 'class-validator';
import { accessOf, Scope } from '../../shared/access';
import { logChange } from '../../shared/change-log';
import { APPLIED, fromDate, IsInstant, OpContext, Outcome, parse, Rejected, toDate } from '../../shared/operation';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

class VisitPlan {
  @IsUUID() id!: string;
  @IsUUID() pondId!: string;
  @IsOptional() @IsUUID() alertId?: string;
  @IsString() @Length(1, 200) @Matches(/\S/) reason!: string;
  @IsUUID() personId!: string;
  @Matches(DATE) startDate!: string;
  /** How long the visits go on, from the first day. */
  @IsInt() @Min(1) @Max(60) days!: number;
  /** 1 is daily, 2 every other day. */
  @IsInt() @Min(1) @Max(7) every!: number;
}

class VisitDone {
  @IsUUID() id!: string;
  /** The planned day this visit was for. */
  @Matches(DATE) date!: string;
  @IsString() @Length(1, 1000) @Matches(/\S/) found!: string;
  @IsOptional() @IsString() @Length(0, 1000) advice?: string;
  @IsInstant() doneAt!: string;
}

class VisitExtend {
  @IsUUID() id!: string;
  @IsInt() @Min(1) @Max(60) days!: number;
}

class VisitClose {
  @IsUUID() id!: string;
  @IsIn(['solved', 'cancelled']) outcome!: 'solved' | 'cancelled';
  @Matches(DATE) date!: string;
}

/** Someone who can be sent to a pond: they may make entries there. */
export interface Visitor {
  id: string;
  name: string | null;
  role: string;
  ref: string;
  ponds: string[];
}

/** Who a planner can send, with the ponds that both of them work at. Numbers stay with those who manage staff. */
export async function visitors(tx: Prisma.TransactionClient, tenantId: string, planner: Scope): Promise<Visitor[]> {
  const ponds = await tx.pond.findMany({ where: { deletedAt: null }, select: { id: true, farmId: true } });
  const members = await tx.membership.findMany({ where: { revokedAt: null }, orderBy: { createdAt: 'asc' } });
  const users = await tx.user.findMany({
    where: { id: { in: members.map((m) => m.userId) } },
    select: { id: true, name: true, mobile: true },
  });
  const found: Visitor[] = [];
  for (const m of members) {
    const user = users.find((u) => u.id === m.userId);
    const access = await accessOf(tx, tenantId, m.id, m.roleKey);
    if (!user || !access.permissions.includes('entry.create')) continue;
    const both = ponds.filter((p) => planner.pond(p.id, p.farmId) && access.scope.pond(p.id, p.farmId)).map((p) => p.id);
    if (both.length) found.push({ id: user.id, name: user.name, role: m.roleKey, ref: user.mobile.slice(-4), ponds: both });
  }
  return found;
}

/** A plan may be made for later, and one made without network arrives late. */
function startOf(value: string): Date {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || fromDate(date) !== value) throw new Rejected('invalid', ['startDate']);
  if (Math.abs(date.getTime() - Date.now()) > 90 * DAY_MS) throw new Rejected('invalid', ['startDate']);
  return date;
}

export async function visitPlan({ tx, tenantId, userId }: OpContext, payload: unknown): Promise<Outcome> {
  const d = parse(VisitPlan, payload);
  const startDate = startOf(d.startDate);
  const pond = await tx.pond.findFirst({ where: { id: d.pondId, deletedAt: null } });
  if (!pond) throw new Rejected('unknown_pond');
  const member = await tx.membership.findFirst({ where: { userId: d.personId, revokedAt: null } });
  const person = member && (await accessOf(tx, tenantId, member.id, member.roleKey));
  if (!person?.permissions.includes('entry.create') || !person.scope.pond(pond.id, pond.farmId)) {
    throw new Rejected('person_no_access');
  }
  if (d.alertId) {
    const alert = await tx.alert.findUnique({ where: { id: d.alertId } });
    if (alert?.pondId !== pond.id) throw new Rejected('unknown_alert');
    if (await tx.visitPlan.findFirst({ where: { alertId: d.alertId, status: 'open' } })) throw new Rejected('visit_exists');
  }
  await tx.visitPlan.create({
    data: {
      id: d.id,
      tenantId,
      pondId: pond.id,
      alertId: d.alertId ?? null,
      reason: d.reason.trim(),
      personId: d.personId,
      startDate,
      days: d.days,
      everyDays: d.every,
      createdBy: userId,
    },
  });
  await logChange(tx, tenantId, 'visit', d.id);
  return APPLIED;
}

async function planOf(tx: Prisma.TransactionClient, id: string) {
  const plan = await tx.visitPlan.findUnique({ where: { id } });
  if (!plan) throw new Rejected('unknown_visit');
  return plan;
}

/**
 * What was found on one day. It is kept even when the plan was closed meanwhile, because the person may have
 * been at the pond without network. Only whoever wrote it may write it again.
 */
export async function visitDone({ tx, tenantId, userId }: OpContext, payload: unknown): Promise<Outcome> {
  const d = parse(VisitDone, payload);
  const plan = await planOf(tx, d.id);
  const visitDate = toDate(d.date);
  if (!visitDates({ startDate: fromDate(plan.startDate)!, days: plan.days, every: plan.everyDays }).includes(d.date)) {
    throw new Rejected('invalid', ['date']);
  }
  const key = { planId_visitDate: { planId: plan.id, visitDate } };
  const old = await tx.visit.findUnique({ where: key });
  if (old && old.doneBy !== userId) throw new Rejected('visit_done');
  const text = { found: d.found.trim(), advice: d.advice?.trim() || null };
  // A phone's clock may be wrong; a visit is never later than now.
  const doneAt = new Date(Math.min(Date.parse(d.doneAt), Date.now()));
  await tx.visit.upsert({
    where: key,
    create: { tenantId, planId: plan.id, visitDate, doneBy: userId, doneAt, ...text },
    update: text,
  });
  await logChange(tx, tenantId, 'visit', plan.id);
  return APPLIED;
}

export async function visitExtend({ tx, tenantId }: OpContext, payload: unknown): Promise<Outcome> {
  const d = parse(VisitExtend, payload);
  const plan = await planOf(tx, d.id);
  if (plan.status !== 'open') throw new Rejected('visit_closed');
  if (d.days <= plan.days) throw new Rejected('invalid', ['days']);
  await tx.visitPlan.update({ where: { id: plan.id }, data: { days: d.days } });
  await logChange(tx, tenantId, 'visit', plan.id);
  return APPLIED;
}

export async function visitClose({ tx, tenantId, userId }: OpContext, payload: unknown): Promise<Outcome> {
  const d = parse(VisitClose, payload);
  const plan = await planOf(tx, d.id);
  // Two people may close it the same way without knowing of each other.
  if (plan.status === d.outcome) return APPLIED;
  if (plan.status !== 'open') throw new Rejected('visit_closed');
  await tx.visitPlan.update({
    where: { id: plan.id },
    data: { status: d.outcome, closedBy: userId, closedOn: toDate(d.date) },
  });
  await logChange(tx, tenantId, 'visit', plan.id);
  return APPLIED;
}
