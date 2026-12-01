import { Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsIn, IsISO8601, IsOptional, IsUUID, Matches, ValidateNested } from 'class-validator';
import { logChange } from '../../shared/change-log';
import { APPLIED, OpContext, Outcome, parse, Rejected, review, toDate } from '../../shared/operation';
import { addHarvestMoney, HarvestMoney, setHarvestMoneyStatus } from '../finance/money.ops';
import {
  CheckTrayData,
  FeedData,
  HarvestData,
  MortalityData,
  SamplingData,
  SurvivalData,
  WATER_VALUES,
  WaterData,
} from './entry.data';

interface RecordType<T extends object> {
  data: new () => T;
  /** Two active records of one crop, date and key describe the same fact. Null means no limit. */
  key: (data: T) => string | null;
}

const type = <T extends object>(data: new () => T, key: (d: T) => string | null): RecordType<T> => ({ data, key });

const TYPES: Record<string, RecordType<any>> = {
  feed: type(FeedData, (d) => `feed:${d.mealNo}`),
  check_tray: type(CheckTrayData, (d) => `tray:${d.mealNo}`),
  water: type(WaterData, (d) => (d.session === 'other' ? null : `water:${d.session}`)),
  mortality: type(MortalityData, () => null),
  sampling: type(SamplingData, () => 'sampling'),
  harvest: type(HarvestData, () => null),
  survival: type(SurvivalData, () => 'survival'),
};

class RecordCreate {
  @IsUUID() id!: string;
  @IsUUID() cropId!: string;
  @IsIn(Object.keys(TYPES)) type!: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/) localDate!: string;
  @IsISO8601() occurredAt!: string;
  @IsOptional() @IsUUID() supersedesId?: string;
  /** Only on a harvest, and only from a user who may edit money. */
  @IsOptional() @ValidateNested() @Type(() => HarvestMoney) money?: HarvestMoney;
}

class Target {
  @IsUUID() id!: string;
}

export async function recordCreate(context: OpContext, payload: unknown): Promise<Outcome> {
  const { tx, tenantId, userId } = context;
  const { data, ...rest } = (payload ?? {}) as Record<string, unknown>;
  const d = parse(RecordCreate, rest);
  const spec = TYPES[d.type]!;
  const body = parse<any>(spec.data, data);
  if (d.type === 'water' && !WATER_VALUES.some((v) => body[v] !== undefined && body[v] !== null)) {
    throw new Rejected('invalid', ['data']);
  }
  if (d.money && d.type !== 'harvest') throw new Rejected('invalid', ['money']);

  const crop = await tx.crop.findUnique({ where: { id: d.cropId } });
  if (!crop) throw new Rejected('unknown_crop');
  if (d.type === 'harvest' && crop.status === 'preparation') throw new Rejected('crop_not_stocked');
  if (await tx.factRecord.findUnique({ where: { id: d.id } })) throw new Rejected('id_conflict');

  const localDate = toDate(d.localDate);
  const naturalKey = spec.key(body);
  let reason: string | undefined = crop.status === 'closed' ? 'crop_closed' : undefined;

  let replaced: string | undefined;
  if (d.supersedesId) {
    const target = await tx.factRecord.findFirst({ where: { id: d.supersedesId, cropId: crop.id, type: d.type } });
    if (!target) throw new Rejected('unknown_record');
    if (target.status !== 'active') reason ??= 'already_corrected';
    else replaced = target.id;
  }
  if (!reason && naturalKey) {
    const same = await tx.factRecord.findFirst({
      where: { cropId: crop.id, localDate, naturalKey, status: 'active', NOT: replaced ? { id: replaced } : undefined },
    });
    if (same) reason = 'duplicate';
  }
  if (!reason && replaced) {
    await tx.factRecord.update({ where: { id: replaced }, data: { status: 'superseded' } });
    await logChange(tx, tenantId, 'record', replaced);
    await setHarvestMoneyStatus(context, replaced, 'superseded');
  }

  const status = reason ? 'review' : 'active';
  const occurredAt = new Date(d.occurredAt);
  await tx.factRecord.create({
    data: {
      id: d.id,
      tenantId,
      cropId: crop.id,
      type: d.type,
      localDate,
      naturalKey,
      data: { ...body } as Prisma.InputJsonObject,
      occurredAt,
      createdBy: userId,
      supersedesId: d.supersedesId,
      status,
      reviewReason: reason,
    },
  });
  await logChange(tx, tenantId, 'record', d.id);
  if (d.money) {
    await addHarvestMoney(
      context,
      { id: d.id, cropId: crop.id, localDate, occurredAt, status, reviewReason: reason },
      d.money,
    );
  }
  if (!reason && d.type === 'harvest' && body.final) await closeCrop(context, crop.id);
  return reason ? review(reason) : APPLIED;
}

export async function recordVoid(context: OpContext, payload: unknown): Promise<Outcome> {
  const { tx, tenantId } = context;
  const { id } = parse(Target, payload);
  const row = await tx.factRecord.findUnique({ where: { id } });
  if (!row) throw new Rejected('unknown_record');
  const crop = await tx.crop.findUnique({ where: { id: row.cropId } });
  // Discarding something that was never counted is always allowed.
  if (row.status !== 'review' && crop?.status === 'closed') throw new Rejected('crop_closed');
  await tx.factRecord.update({ where: { id }, data: { status: 'void' } });
  await logChange(tx, tenantId, 'record', id);
  await setHarvestMoneyStatus(context, id, 'void');
  return APPLIED;
}

/** Owner accepts a held entry. It replaces any active entry describing the same fact. */
export async function recordAccept(context: OpContext, payload: unknown): Promise<Outcome> {
  const { tx, tenantId } = context;
  const { id } = parse(Target, payload);
  const row = await tx.factRecord.findUnique({ where: { id } });
  if (!row) throw new Rejected('unknown_record');
  if (row.status !== 'review') throw new Rejected('not_in_review');

  const clashes = await tx.factRecord.findMany({
    where: {
      cropId: row.cropId,
      status: 'active',
      OR: [
        ...(row.naturalKey ? [{ localDate: row.localDate, naturalKey: row.naturalKey }] : []),
        ...(row.supersedesId ? [{ id: row.supersedesId }] : []),
      ],
    },
  });
  // Prisma matches nothing for an empty OR.
  for (const other of clashes) {
    await tx.factRecord.update({ where: { id: other.id }, data: { status: 'superseded' } });
    await logChange(tx, tenantId, 'record', other.id);
    await setHarvestMoneyStatus(context, other.id, 'superseded');
  }
  await tx.factRecord.update({ where: { id }, data: { status: 'active', reviewReason: null } });
  await logChange(tx, tenantId, 'record', id);
  await setHarvestMoneyStatus(context, id, 'active');
  if (row.type === 'harvest' && (row.data as { final?: boolean }).final) await closeCrop(context, row.cropId);
  return APPLIED;
}

async function closeCrop({ tx, tenantId }: OpContext, cropId: string) {
  const changed = await tx.crop.updateMany({
    where: { id: cropId, status: { not: 'closed' } },
    data: { status: 'closed', closedAt: new Date() },
  });
  if (changed.count) await logChange(tx, tenantId, 'crop', cropId);
}
