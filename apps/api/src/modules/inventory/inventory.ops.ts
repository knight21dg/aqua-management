import { IsIn, IsInt, IsOptional, IsString, IsUUID, Length, Matches, Max, Min } from 'class-validator';
import { logChange } from '../../shared/change-log';
import { logParty } from '../party/party.ops';
import { APPLIED, OpContext, Outcome, parse, Rejected } from '../../shared/operation';

const NOT_BLANK = /\S/;

export const PRODUCT_TYPES = ['feed', 'medicine', 'mineral', 'probiotic', 'chemical', 'diesel', 'other'];

class ProductCreate {
  @IsUUID() id!: string;
  @IsString() @Length(1, 80) @Matches(NOT_BLANK) name!: string;
  @IsIn(PRODUCT_TYPES) type!: string;
  @IsIn(['kg', 'litre', 'piece']) unit!: string;
  /** What is inside, as the label says. */
  @IsOptional() @IsString() @Length(1, 300) @Matches(NOT_BLANK) ingredients?: string;
}

/** The kind and the unit are fixed: stock already counted would change its meaning. */
class ProductUpdate {
  @IsUUID() id!: string;
  @IsString() @Length(1, 80) @Matches(NOT_BLANK) name!: string;
  /** Null takes the lowest amount away; absent leaves it as it is. */
  @IsOptional() @IsInt() @Min(1) @Max(1_000_000_000) minQuantity?: number | null;
  /** The same: null takes it away, absent leaves it. */
  @IsOptional() @IsString() @Length(1, 300) @Matches(NOT_BLANK) ingredients?: string | null;
}

export async function productUpdate({ tx, tenantId }: OpContext, payload: unknown): Promise<Outcome> {
  const d = parse(ProductUpdate, payload);
  if (!(await tx.product.findUnique({ where: { id: d.id } }))) throw new Rejected('unknown_product');
  await tx.product.update({ where: { id: d.id }, data: { name: d.name.trim(), minQuantity: d.minQuantity, ingredients: d.ingredients } });
  await logChange(tx, tenantId, 'product', d.id);
  return APPLIED;
}

class DealerCreate {
  @IsUUID() id!: string;
  @IsString() @Length(1, 80) @Matches(NOT_BLANK) name!: string;
  @IsOptional() @Matches(/^\+91[6-9]\d{9}$/) mobile?: string;
}

export async function productCreate({ tx, tenantId }: OpContext, payload: unknown): Promise<Outcome> {
  const d = parse(ProductCreate, payload);
  // Feed is counted in kilograms because feed entries are in grams.
  if (d.type === 'feed' && d.unit !== 'kg') throw new Rejected('invalid', ['unit']);
  if (await tx.product.findUnique({ where: { id: d.id } })) throw new Rejected('id_conflict');
  await tx.product.create({ data: { ...d, name: d.name.trim(), tenantId } });
  await logChange(tx, tenantId, 'product', d.id);
  return APPLIED;
}

export async function dealerCreate({ tx, tenantId }: OpContext, payload: unknown): Promise<Outcome> {
  const d = parse(DealerCreate, payload);
  if (await tx.party.findUnique({ where: { id: d.id } })) throw new Rejected('id_conflict');
  // Still sent by the phone and website as it was before parties; the dealer becomes a party of that kind.
  await tx.party.create({ data: { ...d, kind: 'dealer', name: d.name.trim(), tenantId } });
  await logParty(tx, tenantId, d.id, 'dealer');
  return APPLIED;
}
