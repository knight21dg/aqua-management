import { Prisma } from '@prisma/client';
import { IsIn, IsObject, IsOptional, IsUUID, Matches } from 'class-validator';
import { logChange } from '../../shared/change-log';
import { replacementsOf } from '../../shared/corrections';
import { APPLIED, IsInstant, OpContext, Outcome, parse, Rejected, review, toDate } from '../../shared/operation';
import { refreshAlerts } from '../alerts/alert.eval';
import { closeCrop, reopenCrop } from '../crop/crop.ops';
import {
  addLinkedMoney,
  checkPurchase,
  checkSale,
  HarvestMoney,
  holdTypedExpenses,
  PurchaseMoney,
  hasPrice,
  setLinkedMoneyStatus,
} from '../finance/money.ops';
import { freezeStockCost } from '../inventory/stock.cost';
import {
  CheckTrayData,
  CountData,
  DelayData,
  FeedData,
  HarvestData,
  IssueData,
  LabData,
  MortalityData,
  ReceiptData,
  SamplingData,
  SurvivalData,
  TreatmentData,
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
  // The same quantity of one product, bought for one farm on one day, is probably one bill entered twice.
  receipt: type(ReceiptData, (d) => `receipt:${d.productId}:${d.quantity}`),
  // Counting again is a new count: the later one holds.
  count: type(CountData, () => null),
  issue: type(IssueData, () => null),
  treatment: type(TreatmentData, () => null),
  lab: type(LabData, () => null),
  delay: type(DelayData, (d) => `delay:${d.planId}`),
};

class RecordCreate {
  @IsUUID() id!: string;
  /** A receipt and a stock count belong to a farm's store; every other type belongs to a crop. */
  @IsOptional() @IsUUID() cropId?: string;
  @IsOptional() @IsUUID() farmId?: string;
  @IsIn(Object.keys(TYPES)) type!: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/) localDate!: string;
  @IsInstant() occurredAt!: string;
  @IsOptional() @IsUUID() supersedesId?: string;
  /** Price of a harvest or a receipt; only from a user who may edit money. Validated by type.
   * A receipt without it is a delivery waiting for its price (money.price). */
  @IsOptional() @IsObject() money?: Record<string, unknown>;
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
  if (d.type === 'lab' && (body.result === 'found') !== /\S/.test(body.found ?? '')) throw new Rejected('invalid', ['data.found']);
  const receipt = d.type === 'receipt';
  const store = receipt || d.type === 'count';
  if (store ? !d.farmId || d.cropId : !d.cropId || d.farmId) throw new Rejected('invalid', ['cropId', 'farmId']);
  if (d.money && d.type !== 'harvest' && !receipt) throw new Rejected('invalid', ['money']);
  const money = d.money
    ? parse<HarvestMoney | PurchaseMoney>(receipt ? PurchaseMoney : HarvestMoney, d.money)
    : undefined;
  if (money instanceof PurchaseMoney) await checkPurchase(context, money);
  if (money instanceof HarvestMoney) await checkSale(context, money);

  const crop = store ? null : await tx.crop.findUnique({ where: { id: d.cropId! } });
  if (!store && !crop) throw new Rejected('unknown_crop');
  if (store && !(await tx.farm.findFirst({ where: { id: d.farmId!, deletedAt: null } }))) {
    throw new Rejected('unknown_farm');
  }
  if (d.type === 'harvest' && crop!.status === 'preparation') throw new Rejected('crop_not_stocked');
  if (body.productId) {
    const product = await tx.product.findUnique({ where: { id: body.productId } });
    if (!product) throw new Rejected('unknown_product');
    if (d.type === 'feed' && product.type !== 'feed') throw new Rejected('invalid', ['data.productId']);
  }
  if (await tx.factRecord.findUnique({ where: { id: d.id } })) throw new Rejected('id_conflict');

  const localDate = toDate(d.localDate);
  const naturalKey = spec.key(body);
  // A report often comes after the harvest that closed the crop, and changes none of its figures.
  let reason: string | undefined = crop?.status === 'closed' && d.type !== 'lab' ? 'crop_closed' : undefined;

  let replaced: string | undefined;
  if (d.supersedesId) {
    const target = await tx.factRecord.findFirst({
      where: { id: d.supersedesId, cropId: crop?.id ?? null, farmId: d.farmId ?? null, type: d.type },
    });
    if (!target) throw new Rejected('unknown_record');
    // The old price stops counting with its entry, so the correction has to say the price again.
    if (!money && (await hasPrice(tx, target.id))) throw new Rejected('price_needed');
    if (target.status !== 'active') reason ??= 'already_corrected';
    else replaced = target.id;
  }
  if (!reason && naturalKey) {
    const same = await tx.factRecord.findMany({
      where: {
        cropId: crop?.id ?? null,
        farmId: d.farmId ?? null,
        localDate,
        naturalKey,
        status: 'active',
        NOT: replaced ? { id: replaced } : undefined,
      },
    });
    if (receipt) {
      // Two different batch numbers show two deliveries.
      const batch = (r: { data: Prisma.JsonValue }) => (r.data as { batchNo?: string }).batchNo;
      if (same.some((r) => !body.batchNo || !batch(r) || batch(r) === body.batchNo)) reason = 'duplicate_purchase';
    } else if (same.length) reason = 'duplicate';
  }
  if (!reason && replaced) {
    await tx.factRecord.update({ where: { id: replaced }, data: { status: 'superseded' } });
    await logChange(tx, tenantId, 'record', replaced);
    await setLinkedMoneyStatus(context, replaced, 'superseded');
  }

  const status = reason ? 'review' : 'active';
  const occurredAt = new Date(d.occurredAt);
  await tx.factRecord.create({
    data: {
      id: d.id,
      tenantId,
      cropId: crop?.id,
      farmId: d.farmId,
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
  if (money) {
    await addLinkedMoney(
      context,
      receipt ? 'purchase' : 'harvest_money',
      { id: d.id, cropId: crop?.id ?? null, localDate, occurredAt, status, reviewReason: reason },
      money,
    );
  }
  if (!reason && receipt) await holdTypedExpenses(context, d.farmId!, body.productId);
  if (!reason && d.type === 'harvest' && body.final) await closeCrop(context, crop!.id);
  if (!reason && d.type === 'water') await refreshAlerts(context, crop!.id);
  return reason ? review(reason) : APPLIED;
}

export async function recordVoid(context: OpContext, payload: unknown): Promise<Outcome> {
  const { tx, tenantId } = context;
  const { id } = parse(Target, payload);
  const row = await tx.factRecord.findUnique({ where: { id } });
  if (!row) throw new Rejected('unknown_record');
  // What counts now is the correction, which is the thing to remove.
  if (row.status === 'superseded') throw new Rejected('already_corrected');
  const crop = row.cropId ? await tx.crop.findUnique({ where: { id: row.cropId } }) : null;
  // A final harvest entered by mistake must be removable, which opens the crop again.
  const closing = row.status === 'active' && row.type === 'harvest' && isFinal(row.data);
  // Discarding something that was never counted is always allowed.
  if (row.status !== 'review' && crop?.status === 'closed' && !closing && row.type !== 'lab') throw new Rejected('crop_closed');
  await tx.factRecord.update({ where: { id }, data: { status: 'void' } });
  await logChange(tx, tenantId, 'record', id);
  await setLinkedMoneyStatus(context, id, 'void');
  if (closing && crop?.status === 'closed') {
    const others = await tx.factRecord.findMany({ where: { cropId: crop.id, type: 'harvest', status: 'active' } });
    if (!others.some((h) => isFinal(h.data))) await reopenCrop(context, crop.id);
  }
  if (row.type === 'water') await refreshAlerts(context, row.cropId!);
  return APPLIED;
}

/** Owner accepts a held entry. It replaces any active entry describing the same fact. */
export async function recordAccept(context: OpContext, payload: unknown): Promise<Outcome> {
  const { tx, tenantId } = context;
  const { id } = parse(Target, payload);
  const row = await tx.factRecord.findUnique({ where: { id } });
  if (!row) throw new Rejected('unknown_record');
  if (row.status !== 'review') throw new Rejected('not_in_review');

  // Accepting a purchase that looked like a repeat means it was a second delivery: both count.
  const sameFact = row.naturalKey && row.type !== 'receipt';
  const replaced = row.supersedesId
    ? [
        row.supersedesId,
        ...(await replacementsOf(row.supersedesId, (ids) =>
          tx.factRecord.findMany({ where: { supersedesId: { in: ids } }, select: { id: true } }),
        )),
      ]
    : [];
  const clashes = await tx.factRecord.findMany({
    where: {
      cropId: row.cropId,
      farmId: row.farmId,
      status: 'active',
      OR: [
        ...(sameFact ? [{ localDate: row.localDate, naturalKey: row.naturalKey }] : []),
        ...(replaced.length ? [{ id: { in: replaced } }] : []),
      ],
    },
  });
  // Prisma matches nothing for an empty OR.
  if (!(await hasPrice(tx, row.id))) {
    for (const other of clashes) if (await hasPrice(tx, other.id)) throw new Rejected('price_needed');
  }
  for (const other of clashes) {
    await tx.factRecord.update({ where: { id: other.id }, data: { status: 'superseded' } });
    await logChange(tx, tenantId, 'record', other.id);
    await setLinkedMoneyStatus(context, other.id, 'superseded');
  }
  await tx.factRecord.update({ where: { id }, data: { status: 'active', reviewReason: null } });
  await logChange(tx, tenantId, 'record', id);
  await setLinkedMoneyStatus(context, id, 'active');
  if (row.type === 'receipt') {
    await holdTypedExpenses(context, row.farmId!, (row.data as { productId: string }).productId);
  }
  if (row.cropId) {
    const crop = await tx.crop.findUniqueOrThrow({ where: { id: row.cropId } });
    // The owner has just added something to a closed crop, so its stock cost is worked out again.
    if (crop.status === 'closed') await freezeStockCost(context, crop.id);
    else if (row.type === 'harvest' && isFinal(row.data)) await closeCrop(context, crop.id);
    if (row.type === 'water') await refreshAlerts(context, crop.id);
  }
  return APPLIED;
}

const isFinal = (data: Prisma.JsonValue) => (data as { final?: boolean }).final === true;
