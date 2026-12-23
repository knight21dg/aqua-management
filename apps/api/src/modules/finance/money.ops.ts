import { IsIn, IsInt, IsOptional, IsString, IsUUID, Length, Matches, Max, Min } from 'class-validator';
import { Prisma } from '@prisma/client';
import { splitPaise } from '@aquaflow/farm';
import { randomUUID } from 'node:crypto';
import { logChange } from '../../shared/change-log';
import { replacementsOf } from '../../shared/corrections';
import { APPLIED, IsInstant, OpContext, Outcome, parse, Rejected, review, toDate } from '../../shared/operation';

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

class BuyerPaymentData {
  @IsUUID() buyerId!: string;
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

/** Sales and payments received are kept for parties added as buyers. */
async function requireBuyer(tx: Prisma.TransactionClient, id: string) {
  const party = await tx.party.findUnique({ where: { id } });
  if (!party) throw new Rejected('unknown_party');
  if (party.kind !== 'buyer') throw new Rejected('not_a_buyer');
  if (party.hiddenAt) throw new Rejected('party_hidden');
}

/** The buyer named in a harvest's price must exist. */
export async function checkSale({ tx }: OpContext, money: HarvestMoney) {
  if (money.buyerId) await requireBuyer(tx, money.buyerId);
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
  /** Who bought it, and so owes the price until it is paid. */
  @IsOptional() @IsUUID() buyerId?: string;
}

class MoneyCreate {
  @IsUUID() id!: string;
  /** Absent for a payment to a dealer or from a buyer. */
  @IsOptional() @IsUUID() cropId?: string;
  @IsIn(['expense', 'expected_price', 'dealer_payment', 'buyer_payment']) type!: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/) localDate!: string;
  @IsInstant() occurredAt!: string;
  @IsOptional() @IsUUID() supersedesId?: string;
}

class Target {
  @IsUUID() id!: string;
}

export async function moneyCreate({ tx, tenantId, userId }: OpContext, payload: unknown): Promise<Outcome> {
  const { data, ...rest } = (payload ?? {}) as Record<string, unknown>;
  // The envelope here; the inner object is validated by type.
  const d = parse(MoneyCreate, rest);
  const payloadType = {
    expense: ExpenseData,
    expected_price: ExpectedPriceData,
    dealer_payment: DealerPaymentData,
    buyer_payment: BuyerPaymentData,
  }[d.type as 'expense' | 'expected_price' | 'dealer_payment' | 'buyer_payment'];
  const body = parse<any>(payloadType as new () => object, data);

  const forCrop = d.type === 'expense' || d.type === 'expected_price';
  if (forCrop !== (d.cropId !== undefined && d.cropId !== null)) throw new Rejected('invalid', ['cropId']);
  const crop = forCrop ? await tx.crop.findUnique({ where: { id: d.cropId! } }) : null;
  if (forCrop && !crop) throw new Rejected('unknown_crop');
  if (d.type === 'dealer_payment') await requireParty(tx, body.dealerId);
  if (d.type === 'buyer_payment') await requireBuyer(tx, body.buyerId);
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
    if (isShared(target.data)) throw new Rejected('shared_cost');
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

class MoneySplit {
  /** Names the bill; each share gets an id of its own. */
  @IsUUID() id!: string;
  @IsUUID() farmId!: string;
  @IsIn(['area', 'equal']) by!: 'area' | 'equal';
  @IsIn(EXPENSE_CATEGORIES) category!: string;
  @IsInt() @Min(1) @Max(MAX_PAISE) amountPaise!: number;
  @IsOptional() @IsString() @Length(1, 200) note?: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/) localDate!: string;
  @IsInstant() occurredAt!: string;
}

const isShared = (data: Prisma.JsonValue) => (data as { shared?: unknown }).shared !== undefined;

/**
 * A bill for a whole farm, split over the ponds whose crop had begun by that day and is still open (MNY-02).
 * The split is worked out once, here, and saved as an ordinary expense for each pond, so every figure of a
 * crop stays the sum of its own rows and a later change to the farm does not alter it.
 */
export async function moneySplit({ tx, tenantId, userId }: OpContext, payload: unknown): Promise<Outcome> {
  const d = parse(MoneySplit, payload);
  if (!(await tx.farm.findFirst({ where: { id: d.farmId, deletedAt: null } }))) throw new Rejected('unknown_farm');
  if (await boughtIntoStock(tx, d.farmId, d.category)) throw new Rejected('use_stock');
  if ((await sharesOf(tx, d.id)).length) throw new Rejected('id_conflict');

  const localDate = toDate(d.localDate);
  const ponds = await tx.pond.findMany({ where: { farmId: d.farmId, deletedAt: null }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] });
  const crops = await tx.crop.findMany({
    where: { pondId: { in: ponds.map((p) => p.id) }, status: { not: 'closed' }, startDate: { lte: localDate } },
  });
  const into = ponds.flatMap((pond) => crops.filter((c) => c.pondId === pond.id).map((crop) => ({ pond, crop })));
  if (!into.length) throw new Rejected('no_running_crop');
  const shares = splitPaise(d.amountPaise, into.map(({ pond }) => (d.by === 'area' ? Number(pond.areaM2) : 1)));
  if (shares.some((paise) => paise < 1)) throw new Rejected('invalid', ['amountPaise']);

  // The same bill typed twice. A held bill would be decided pond by pond, so it is refused whole.
  const sameDay = await tx.moneyRecord.findMany({
    where: { cropId: { in: into.map(({ crop }) => crop.id) }, type: 'expense', status: 'active', localDate },
  });
  const bills = new Map<string, number>();
  for (const row of sameDay) {
    const data = row.data as { shared?: { id: string }; category: string; amountPaise: number; note?: string };
    if (!data.shared || data.category !== d.category || (data.note ?? '') !== (d.note ?? '')) continue;
    bills.set(data.shared.id, (bills.get(data.shared.id) ?? 0) + data.amountPaise);
  }
  if ([...bills.values()].includes(d.amountPaise)) throw new Rejected('duplicate_shared');

  for (const [i, { crop }] of into.entries()) {
    const id = randomUUID();
    await tx.moneyRecord.create({
      data: {
        id,
        tenantId,
        cropId: crop.id,
        type: 'expense',
        localDate,
        data: { category: d.category, amountPaise: shares[i]!, ...(d.note ? { note: d.note } : {}), shared: { id: d.id, by: d.by } },
        occurredAt: new Date(d.occurredAt),
        createdBy: userId,
        status: 'active',
      },
    });
    await logChange(tx, tenantId, 'money', id);
  }
  return APPLIED;
}

/** Every share of a farm's bill that is counted or held. */
export const sharesOf = (tx: Prisma.TransactionClient, id: string) =>
  tx.moneyRecord.findMany({
    where: { type: 'expense', status: { in: ['active', 'review'] }, data: { path: ['shared', 'id'], equals: id } },
  });

/** Takes a farm's bill off all its ponds together. */
export async function moneyUnsplit({ tx, tenantId }: OpContext, payload: unknown): Promise<Outcome> {
  const { id } = parse(Target, payload);
  const rows = await sharesOf(tx, id);
  if (!rows.length) throw new Rejected('unknown_record');
  const closed = await tx.crop.count({ where: { id: { in: rows.map((r) => r.cropId!) }, status: 'closed' } });
  if (closed) throw new Rejected('shared_closed');
  for (const row of rows) {
    await tx.moneyRecord.update({ where: { id: row.id }, data: { status: 'void' } });
    await logChange(tx, tenantId, 'money', row.id);
  }
  return APPLIED;
}

class NameBuyer {
  /** The price of the harvest. */
  @IsUUID() id!: string;
  @IsUUID() buyerId!: string;
}

/**
 * Says who bought a harvest whose price is already recorded. The amount does not change, so a closed crop
 * allows it. As with any correction, the row is replaced and the earlier one kept.
 */
export async function moneyBuyer({ tx, tenantId, userId }: OpContext, payload: unknown): Promise<Outcome> {
  const { id, buyerId } = parse(NameBuyer, payload);
  await requireBuyer(tx, buyerId);
  const row = await tx.moneyRecord.findUnique({ where: { id } });
  if (!row || row.type !== 'harvest_money') throw new Rejected('unknown_record');
  if (row.status === 'superseded') throw new Rejected('already_corrected');
  if (row.status !== 'active') throw new Rejected('not_active');
  if ((row.data as { buyerId?: string }).buyerId === buyerId) return APPLIED;
  await tx.moneyRecord.update({ where: { id }, data: { status: 'superseded' } });
  await logChange(tx, tenantId, 'money', id);
  const next = randomUUID();
  await tx.moneyRecord.create({
    data: {
      id: next,
      tenantId,
      cropId: row.cropId,
      recordId: row.recordId,
      type: row.type,
      localDate: row.localDate,
      data: { ...(row.data as Prisma.JsonObject), buyerId },
      occurredAt: row.occurredAt,
      createdBy: userId,
      supersedesId: id,
      status: 'active',
    },
  });
  await logChange(tx, tenantId, 'money', next);
  return APPLIED;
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
  body: { amountPaise?: number; dealerId?: string; buyerId?: string; category?: string },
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
    const other = row.data as typeof body;
    return (
      other.amountPaise === body.amountPaise &&
      other.dealerId === body.dealerId &&
      other.buyerId === body.buyerId &&
      other.category === body.category
    );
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
  // Taking one pond's share away would leave part of the bill counted nowhere.
  if (row.status === 'active' && isShared(row.data)) throw new Rejected('shared_cost');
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
