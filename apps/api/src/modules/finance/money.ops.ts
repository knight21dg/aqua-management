import { IsIn, IsInt, IsISO8601, IsOptional, IsString, IsUUID, Length, Matches, Max, Min } from 'class-validator';
import { Prisma } from '@prisma/client';
import { logChange } from '../../shared/change-log';
import { replacementsOf } from '../../shared/corrections';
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

class DealerPaymentData {
  @IsUUID() dealerId!: string;
  @IsInt() @Min(1) @Max(MAX_PAISE) amountPaise!: number;
  @IsOptional() @IsString() @Length(1, 200) note?: string;
}

/** The price of a stock receipt. A credit purchase adds to the dealer's ledger (INV-03). */
export class PurchaseMoney {
  @IsUUID() id!: string;
  @IsInt() @Min(0) @Max(MAX_PAISE) totalPaise!: number;
  @IsIn(['cash', 'credit']) payment!: string;
  @IsOptional() @IsUUID() dealerId?: string;
}

class PriceDelivery extends PurchaseMoney {
  @IsUUID() recordId!: string;
}

/** The party an entry names must exist, and a hidden party takes no new entries. */
async function requireParty(tx: Prisma.TransactionClient, id: string) {
  const party = await tx.party.findUnique({ where: { id } });
  if (!party) throw new Rejected('unknown_dealer');
  if (party.hiddenAt) throw new Rejected('party_hidden');
}

/** A credit purchase needs the dealer who is owed, and a named dealer must exist. */
export async function checkPurchase({ tx }: OpContext, money: PurchaseMoney) {
  if (money.payment === 'credit' && !money.dealerId) throw new Rejected('invalid', ['money.dealerId']);
  if (money.dealerId) await requireParty(tx, money.dealerId);
}

/** Adds the price to a delivery that was recorded without one. A delivery is priced once. */
export async function moneyPrice(context: OpContext, payload: unknown): Promise<Outcome> {
  const { recordId, ...money } = parse(PriceDelivery, payload);
  await checkPurchase(context, money);
  const record = await context.tx.factRecord.findUnique({ where: { id: recordId } });
  if (!record || record.type !== 'receipt' || record.status !== 'active') throw new Rejected('unknown_record');
  if (await context.tx.moneyRecord.findFirst({ where: { recordId, status: { not: 'void' } } })) {
    throw new Rejected('already_priced');
  }
  await addLinkedMoney(
    context,
    'purchase',
    { id: record.id, cropId: null, localDate: record.localDate, occurredAt: record.occurredAt, status: 'active' },
    money,
  );
  return APPLIED;
}

export class HarvestMoney {
  @IsUUID() id!: string;
  @IsInt() @Min(0) @Max(10_000_000) pricePerKgPaise!: number;
  @IsInt() @Min(0) @Max(MAX_PAISE) deductionsPaise!: number;
}

class MoneyCreate {
  @IsUUID() id!: string;
  /** Absent for a dealer payment. */
  @IsOptional() @IsUUID() cropId?: string;
  @IsIn(['expense', 'expected_price', 'dealer_payment']) type!: string;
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
  const payloadType = { expense: ExpenseData, expected_price: ExpectedPriceData, dealer_payment: DealerPaymentData }[
    d.type as 'expense' | 'expected_price' | 'dealer_payment'
  ];
  const body = parse<any>(payloadType as new () => object, data);

  const forCrop = d.type !== 'dealer_payment';
  if (forCrop !== (d.cropId !== undefined && d.cropId !== null)) throw new Rejected('invalid', ['cropId']);
  const crop = forCrop ? await tx.crop.findUnique({ where: { id: d.cropId! } }) : null;
  if (forCrop && !crop) throw new Rejected('unknown_crop');
  if (d.type === 'dealer_payment') await requireParty(tx, body.dealerId);
  // One rupee is counted once (G-17): what a farm buys into stock becomes pond cost when it is used.
  if (d.type === 'expense') {
    const pond = await tx.pond.findUniqueOrThrow({ where: { id: crop!.pondId } });
    if (await boughtIntoStock(tx, pond.farmId, body.category)) throw new Rejected('use_stock');
  }
  if (await tx.moneyRecord.findUnique({ where: { id: d.id } })) throw new Rejected('id_conflict');

  let reason: string | undefined = crop?.status === 'closed' ? 'crop_closed' : undefined;
  if (!reason && (await looksRepeated(tx, d.type, crop?.id ?? null, d.localDate, body, d.supersedesId))) {
    reason = 'duplicate_money';
  }
  if (d.supersedesId) {
    const target = await tx.moneyRecord.findFirst({
      where: { id: d.supersedesId, cropId: crop?.id ?? null, type: d.type },
    });
    if (!target) throw new Rejected('unknown_record');
    if (target.status !== 'active') reason = reason === 'crop_closed' ? reason : 'already_corrected';
    else if (!reason) {
      await tx.moneyRecord.update({ where: { id: target.id }, data: { status: 'superseded' } });
      await logChange(tx, tenantId, 'money', target.id);
    }
  }

  await tx.moneyRecord.create({
    data: {
      id: d.id,
      tenantId,
      cropId: crop?.id,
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

const STOCK_TYPES: Record<string, string[]> = {
  feed: ['feed'],
  medicine: ['medicine', 'mineral', 'probiotic', 'chemical'],
  diesel: ['diesel'],
};

async function boughtIntoStock(tx: Prisma.TransactionClient, farmId: string, category: string): Promise<boolean> {
  const types = STOCK_TYPES[category];
  if (!types) return false;
  return (await receiptsOf(tx, farmId, types)) > 0;
}

/** How many counted purchases of these kinds of product a farm has. */
async function receiptsOf(tx: Prisma.TransactionClient, farmId: string, types: string[]): Promise<number> {
  const products = await tx.product.findMany({ where: { type: { in: types } }, select: { id: true } });
  const wanted = new Set(products.map((p) => p.id));
  const receipts = await tx.factRecord.findMany({
    where: { farmId, type: 'receipt', status: 'active' },
    select: { data: true },
  });
  return receipts.filter((r) => wanted.has((r.data as { productId: string }).productId)).length;
}

/**
 * When a farm first buys a kind of product into stock, expenses of that kind already typed on its running
 * crops would be counted again once the stock is used. They are held for the owner to decide. Closed crops
 * are left as they were reported. Later purchases do not ask again about an expense the owner accepted.
 */
export async function holdTypedExpenses({ tx, tenantId }: OpContext, farmId: string, productId: string) {
  const product = await tx.product.findUniqueOrThrow({ where: { id: productId } });
  const category = Object.keys(STOCK_TYPES).find((c) => STOCK_TYPES[c]!.includes(product.type));
  if (!category || (await receiptsOf(tx, farmId, STOCK_TYPES[category]!)) !== 1) return;

  const ponds = await tx.pond.findMany({ where: { farmId }, select: { id: true } });
  const crops = await tx.crop.findMany({
    where: { pondId: { in: ponds.map((p) => p.id) }, status: { not: 'closed' } },
    select: { id: true },
  });
  const typed = await tx.moneyRecord.findMany({
    where: {
      cropId: { in: crops.map((c) => c.id) },
      type: 'expense',
      status: 'active',
      data: { path: ['category'], equals: category },
    },
  });
  for (const row of typed) {
    await tx.moneyRecord.update({ where: { id: row.id }, data: { status: 'review', reviewReason: 'bought_into_stock' } });
    await logChange(tx, tenantId, 'money', row.id);
  }
}

/** The same payment or expense, for the same day and amount, is probably one entered on two phones. */
async function looksRepeated(
  tx: Prisma.TransactionClient,
  type: string,
  cropId: string | null,
  localDate: string,
  body: { amountPaise?: number; dealerId?: string; category?: string },
  correcting?: string,
): Promise<boolean> {
  if (type === 'expected_price') return false;
  const same = await tx.moneyRecord.findMany({
    where: {
      cropId,
      type,
      localDate: toDate(localDate),
      status: 'active',
      NOT: correcting ? { id: correcting } : undefined,
    },
  });
  return same.some((row) => {
    const other = row.data as { amountPaise?: number; dealerId?: string; category?: string };
    return other.amountPaise === body.amountPaise && other.dealerId === body.dealerId && other.category === body.category;
  });
}

/** Called by the entries module so that a record and its price are saved together. */
export async function addLinkedMoney(
  { tx, tenantId, userId }: OpContext,
  type: 'harvest_money' | 'purchase',
  record: { id: string; cropId: string | null; localDate: Date; occurredAt: Date; status: string; reviewReason?: string },
  money: HarvestMoney | PurchaseMoney,
): Promise<void> {
  if (await tx.moneyRecord.findUnique({ where: { id: money.id } })) throw new Rejected('id_conflict');
  const { id, ...data } = money;
  await tx.moneyRecord.create({
    data: {
      id,
      tenantId,
      cropId: record.cropId,
      type,
      localDate: record.localDate,
      data: { ...data },
      occurredAt: record.occurredAt,
      createdBy: userId,
      recordId: record.id,
      status: record.status,
      reviewReason: record.reviewReason,
    },
  });
  await logChange(tx, tenantId, 'money', id);
}

/** Whether a harvest or receipt has a price, counted now or before it was replaced. */
export async function hasPrice(tx: Prisma.TransactionClient, recordId: string): Promise<boolean> {
  return (await tx.moneyRecord.findFirst({ where: { recordId, status: { not: 'void' } } })) !== null;
}

/** Keeps a price in step with its harvest or receipt. */
export async function setLinkedMoneyStatus({ tx, tenantId }: OpContext, recordId: string, status: string) {
  const rows = await tx.moneyRecord.findMany({ where: { recordId, status: { not: 'void' } } });
  for (const row of rows) {
    await tx.moneyRecord.update({ where: { id: row.id }, data: { status } });
    await logChange(tx, tenantId, 'money', row.id);
  }
}

export async function moneyVoid({ tx, tenantId }: OpContext, payload: unknown): Promise<Outcome> {
  const { id } = parse(Target, payload);
  const row = await tx.moneyRecord.findUnique({ where: { id } });
  // A linked price is changed through its harvest or receipt.
  if (!row || row.recordId) throw new Rejected('unknown_record');
  // What counts now is the correction, which is the thing to remove.
  if (row.status === 'superseded') throw new Rejected('already_corrected');
  const crop = row.cropId ? await tx.crop.findUnique({ where: { id: row.cropId } }) : null;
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
  if (!row || row.recordId) throw new Rejected('unknown_record');
  if (row.status !== 'review') throw new Rejected('not_in_review');
  if (row.supersedesId) {
    const later = await replacementsOf(row.supersedesId, (ids) =>
      tx.moneyRecord.findMany({ where: { supersedesId: { in: ids } }, select: { id: true } }),
    );
    const counted = await tx.moneyRecord.findMany({
      where: { id: { in: [row.supersedesId, ...later] }, status: 'active' },
      select: { id: true },
    });
    for (const other of counted) {
      await tx.moneyRecord.update({ where: { id: other.id }, data: { status: 'superseded' } });
      await logChange(tx, tenantId, 'money', other.id);
    }
  }
  await tx.moneyRecord.update({ where: { id }, data: { status: 'active', reviewReason: null } });
  await logChange(tx, tenantId, 'money', id);
  return APPLIED;
}
