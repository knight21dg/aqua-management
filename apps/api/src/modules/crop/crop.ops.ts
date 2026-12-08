import { Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Length, Matches, Max, Min, ValidateNested } from 'class-validator';
import { logChange } from '../../shared/change-log';
import { refreshAlerts } from '../alerts/alert.eval';
import { APPLIED, OpContext, Outcome, parse, Rejected, toDate } from '../../shared/operation';
import { freezeStockCost } from '../inventory/stock.cost';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

class Stocking {
  @Matches(DATE) date!: string;
  @IsInt() @Min(1) @Max(100_000_000) plCount!: number;
  @IsOptional() @IsString() @Length(1, 100) hatchery?: string;
}

class CropStart {
  @IsUUID() id!: string;
  @IsUUID() pondId!: string;
  @IsIn(['vannamei', 'black_tiger']) species!: string;
  @Matches(DATE) startDate!: string;
  @IsOptional() @ValidateNested() @Type(() => Stocking) stocking?: Stocking;
}

class CropStock extends Stocking {
  @IsUUID() cropId!: string;
}

class CropClose {
  @IsUUID() cropId!: string;
}

const stockingData = (s: Stocking) => ({
  status: 'stocked',
  stockingDate: toDate(s.date),
  plCount: s.plCount,
  hatchery: s.hatchery,
});

export async function cropStart({ tx, tenantId }: OpContext, payload: unknown): Promise<Outcome> {
  const d = parse(CropStart, payload);
  if (!(await tx.pond.findFirst({ where: { id: d.pondId, deletedAt: null } }))) throw new Rejected('unknown_pond');
  if (await tx.crop.findUnique({ where: { id: d.id } })) throw new Rejected('id_conflict');
  const active = await tx.crop.findFirst({ where: { pondId: d.pondId, status: { not: 'closed' }, deletedAt: null } });
  if (active) throw new Rejected('pond_has_active_crop');
  await tx.crop.create({
    data: {
      id: d.id,
      tenantId,
      pondId: d.pondId,
      species: d.species,
      startDate: toDate(d.startDate),
      ...(d.stocking ? stockingData(d.stocking) : {}),
    },
  });
  await logChange(tx, tenantId, 'crop', d.id);
  return APPLIED;
}

export async function cropStock({ tx, tenantId }: OpContext, payload: unknown): Promise<Outcome> {
  const d = parse(CropStock, payload);
  const crop = await tx.crop.findUnique({ where: { id: d.cropId } });
  if (!crop) throw new Rejected('unknown_crop');
  if (crop.status !== 'preparation') throw new Rejected('already_stocked');
  await tx.crop.update({ where: { id: crop.id }, data: stockingData(d) });
  await logChange(tx, tenantId, 'crop', crop.id);
  return APPLIED;
}

/** Closes a crop that ends without a final harvest, for example after a disease loss. */
export async function cropClose(context: OpContext, payload: unknown): Promise<Outcome> {
  const { tx } = context;
  const d = parse(CropClose, payload);
  const crop = await tx.crop.findUnique({ where: { id: d.cropId } });
  if (!crop) throw new Rejected('unknown_crop');
  await closeCrop(context, crop.id);
  return APPLIED;
}

/** Closes a crop, once, and fixes its stock cost as it stands. */
export async function closeCrop(context: OpContext, cropId: string) {
  const changed = await context.tx.crop.updateMany({
    where: { id: cropId, status: { not: 'closed' } },
    data: { status: 'closed', closedAt: new Date() },
  });
  if (!changed.count) return;
  await freezeStockCost(context, cropId);
  // A closed crop has no water to watch.
  await refreshAlerts(context, cropId);
}

/** The owner chooses to bring a closed crop's stock cost up to date, for example after a late bill. */
export async function cropRecost(context: OpContext, payload: unknown): Promise<Outcome> {
  const d = parse(CropClose, payload);
  const crop = await context.tx.crop.findUnique({ where: { id: d.cropId } });
  if (!crop) throw new Rejected('unknown_crop');
  if (crop.status !== 'closed') throw new Rejected('crop_not_closed');
  await freezeStockCost(context, crop.id);
  return APPLIED;
}

/** The owner opens a closed crop to correct a mistake. Its entries stay as they are. */
export async function cropReopen(context: OpContext, payload: unknown): Promise<Outcome> {
  const d = parse(CropClose, payload);
  const crop = await context.tx.crop.findUnique({ where: { id: d.cropId } });
  if (!crop) throw new Rejected('unknown_crop');
  if (crop.status !== 'closed') throw new Rejected('crop_not_closed');
  await reopenCrop(context, crop.id);
  return APPLIED;
}

/**
 * Opens a closed crop again, as it stood before closing, with its stock cost worked out live. Refused once
 * the pond has a newer crop, because a pond has one running crop at a time.
 */
export async function reopenCrop({ tx, tenantId }: OpContext, cropId: string) {
  const crop = await tx.crop.findUniqueOrThrow({ where: { id: cropId } });
  const newer = await tx.crop.findFirst({
    where: {
      pondId: crop.pondId,
      id: { not: cropId },
      deletedAt: null,
      OR: [{ status: { not: 'closed' } }, { createdAt: { gt: crop.createdAt } }],
    },
  });
  if (newer) throw new Rejected('pond_has_newer_crop');
  await tx.crop.update({
    where: { id: cropId },
    data: { status: crop.stockingDate ? 'stocked' : 'preparation', closedAt: null, frozenStock: Prisma.DbNull },
  });
  await logChange(tx, tenantId, 'crop', cropId);
}
