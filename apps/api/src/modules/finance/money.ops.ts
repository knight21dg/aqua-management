import { IsIn, IsInt, IsISO8601, IsOptional, IsString, IsUUID, Length, Matches, Max, Min } from 'class-validator';
import { Prisma } from '@prisma/client';
import { logChange } from '../../shared/change-log';
import { APPLIED, OpContext, Outcome, parse, Rejected, review, toDate } from '../../shared/operation';

const MAX_PAISE = 1_000_000_000_000;

export const EXPENSE_CATEGORIES = [
  'seed',
  'feed',
  'medicine',
  'power',
  'diesel',
  'labour',
  'lease',
  'repairs',
  'other',
];

class ExpenseData {
  @IsIn(EXPENSE_CATEGORIES) category!: string;
  @IsInt() @Min(1) @Max(MAX_PAISE) amountPaise!: number;
  @IsOptional() @IsString() @Length(1, 200) note?: string;
}

class ExpectedPriceData {
  @IsInt() @Min(1) @Max(10_000_000) pricePerKgPaise!: number;
  @IsInt() @Min(0) @Max(10_000) deductionBp!: number;
}

export class HarvestMoney {
  @IsUUID() id!: string;
  @IsInt() @Min(0) @Max(10_000_000) pricePerKgPaise!: number;
  @IsInt() @Min(0) @Max(MAX_PAISE) deductionsPaise!: number;
}

class MoneyCreate {
  @IsUUID() id!: string;
  @IsUUID() cropId!: string;
  @IsIn(['expense', 'expected_price']) type!: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/) localDate!: string;
  @IsISO8601() occurredAt!: string;
  @IsOptional() @IsUUID() supersedesId?: string;
}

class Target {
  @IsUUID() id!: string;
}

export async function moneyCreate({ tx, tenantId, userId }: OpContext, payload: unknown): Promise<Outcome> {
  const { data, ...rest } = (payload ?? {}) as Record<string, unknown>;
  // The envelope here; the inner object is validated by type.
  const d = parse(MoneyCreate, rest);
  const body = parse<object>(d.type === 'expense' ? ExpenseData : ExpectedPriceData, data);

  const crop = await tx.crop.findUnique({ where: { id: d.cropId } });
  if (!crop) throw new Rejected('unknown_crop');
  if (await tx.moneyRecord.findUnique({ where: { id: d.id } })) throw new Rejected('id_conflict');

  let reason: string | undefined = crop.status === 'closed' ? 'crop_closed' : undefined;
  if (d.supersedesId) {
    const target = await tx.moneyRecord.findFirst({ where: { id: d.supersedesId, cropId: crop.id, type: d.type } });
    if (!target) throw new Rejected('unknown_record');
    if (target.status !== 'active') reason ??= 'already_corrected';
    else if (!reason) {
      await tx.moneyRecord.update({ where: { id: target.id }, data: { status: 'superseded' } });
      await logChange(tx, tenantId, 'money', target.id);
    }
  }

  await tx.moneyRecord.create({
    data: {
      id: d.id,
      tenantId,
      cropId: crop.id,
      type: d.type,
      localDate: toDate(d.localDate),
      data: { ...body } as Prisma.InputJsonObject,
      occurredAt: new Date(d.occurredAt),
      createdBy: userId,
      supersedesId: d.supersedesId,
      status: reason ? 'review' : 'active',
      reviewReason: reason,
    },
  });
  await logChange(tx, tenantId, 'money', d.id);
  return reason ? review(reason) : APPLIED;
}

/** Called by the entries module so that a harvest and its money are saved together. */
export async function addHarvestMoney(
  { tx, tenantId, userId }: OpContext,
  harvest: { id: string; cropId: string; localDate: Date; occurredAt: Date; status: string; reviewReason?: string },
  money: HarvestMoney,
): Promise<void> {
  if (await tx.moneyRecord.findUnique({ where: { id: money.id } })) throw new Rejected('id_conflict');
  const { id, ...data } = money;
  await tx.moneyRecord.create({
    data: {
      id,
      tenantId,
      cropId: harvest.cropId,
      type: 'harvest_money',
      localDate: harvest.localDate,
      data: { ...data },
      occurredAt: harvest.occurredAt,
      createdBy: userId,
      recordId: harvest.id,
      status: harvest.status,
      reviewReason: harvest.reviewReason,
    },
  });
  await logChange(tx, tenantId, 'money', id);
}

/** Keeps harvest money in step with its harvest record. */
export async function setHarvestMoneyStatus({ tx, tenantId }: OpContext, recordId: string, status: string) {
  const rows = await tx.moneyRecord.findMany({ where: { recordId, status: { not: 'void' } } });
  for (const row of rows) {
    await tx.moneyRecord.update({ where: { id: row.id }, data: { status } });
    await logChange(tx, tenantId, 'money', row.id);
  }
}

export async function moneyVoid({ tx, tenantId }: OpContext, payload: unknown): Promise<Outcome> {
  const { id } = parse(Target, payload);
  const row = await tx.moneyRecord.findUnique({ where: { id } });
  if (!row || row.type === 'harvest_money') throw new Rejected('unknown_record');
  const crop = await tx.crop.findUnique({ where: { id: row.cropId } });
  // Discarding something that was never counted is always allowed.
  if (row.status !== 'review' && crop?.status === 'closed') throw new Rejected('crop_closed');
  await tx.moneyRecord.update({ where: { id }, data: { status: 'void' } });
  await logChange(tx, tenantId, 'money', id);
  return APPLIED;
}

/** Owner accepts a money entry held for review, for example a bill that arrived after the crop closed. */
export async function moneyAccept({ tx, tenantId }: OpContext, payload: unknown): Promise<Outcome> {
  const { id } = parse(Target, payload);
  const row = await tx.moneyRecord.findUnique({ where: { id } });
  if (!row || row.type === 'harvest_money') throw new Rejected('unknown_record');
  if (row.status !== 'review') throw new Rejected('not_in_review');
  if (row.supersedesId) {
    await tx.moneyRecord.updateMany({ where: { id: row.supersedesId, status: 'active' }, data: { status: 'superseded' } });
    await logChange(tx, tenantId, 'money', row.supersedesId);
  }
  await tx.moneyRecord.update({ where: { id }, data: { status: 'active', reviewReason: null } });
  await logChange(tx, tenantId, 'money', id);
  return APPLIED;
}
