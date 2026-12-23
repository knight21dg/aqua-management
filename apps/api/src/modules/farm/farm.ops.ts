import { IsIn, IsInt, IsNumber, IsOptional, IsString, IsUUID, Length, Matches, Max, Min } from 'class-validator';
import { logChange } from '../../shared/change-log';
import { APPLIED, OpContext, Outcome, parse, Rejected } from '../../shared/operation';

const NOT_BLANK = /\S/;

class FarmCreate {
  @IsUUID() id!: string;
  @IsString() @Length(1, 100) @Matches(NOT_BLANK) name!: string;
  @IsOptional() @IsString() @Length(1, 100) place?: string;
}

class PondCreate {
  @IsUUID() id!: string;
  @IsUUID() farmId!: string;
  @IsString() @Length(1, 60) @Matches(NOT_BLANK) name!: string;
  @IsNumber({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false }) @Min(1) @Max(1_000_000) areaM2!: number;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.1) @Max(20) depthM?: number;
  @IsOptional() @IsIn(['earthen', 'lined']) pondType?: string;
  @IsOptional() @IsInt() @Min(0) @Max(200) aeratorCount?: number;
}

/** A field left out stays as it is. Nothing is moved or deleted by an update. */
class FarmUpdate {
  @IsUUID() id!: string;
  @IsOptional() @IsString() @Length(1, 100) @Matches(NOT_BLANK) name?: string;
  @IsOptional() @IsString() @Length(1, 100) place?: string;
}

class PondUpdate {
  @IsUUID() id!: string;
  @IsOptional() @IsString() @Length(1, 60) @Matches(NOT_BLANK) name?: string;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false }) @Min(1) @Max(1_000_000) areaM2?: number;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.1) @Max(20) depthM?: number;
  @IsOptional() @IsIn(['earthen', 'lined']) pondType?: string;
  @IsOptional() @IsInt() @Min(0) @Max(200) aeratorCount?: number;
}

const given = (changes: object) =>
  Object.fromEntries(
    Object.entries(changes)
      .filter(([, v]) => v !== undefined && v !== null)
      .map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]),
  );

export async function farmUpdate({ tx, tenantId }: OpContext, payload: unknown): Promise<Outcome> {
  const { id, ...changes } = parse(FarmUpdate, payload);
  if (!(await tx.farm.findFirst({ where: { id, deletedAt: null } }))) throw new Rejected('unknown_farm');
  const data = given(changes);
  if (!Object.keys(data).length) throw new Rejected('invalid', ['data']);
  await tx.farm.update({ where: { id }, data });
  await logChange(tx, tenantId, 'farm', id);
  return APPLIED;
}

export async function pondUpdate({ tx, tenantId }: OpContext, payload: unknown): Promise<Outcome> {
  const { id, ...changes } = parse(PondUpdate, payload);
  if (!(await tx.pond.findFirst({ where: { id, deletedAt: null } }))) throw new Rejected('unknown_pond');
  const data = given(changes);
  if (!Object.keys(data).length) throw new Rejected('invalid', ['data']);
  await tx.pond.update({ where: { id }, data });
  await logChange(tx, tenantId, 'pond', id);
  return APPLIED;
}

export async function farmCreate({ tx, tenantId }: OpContext, payload: unknown): Promise<Outcome> {
  const d = parse(FarmCreate, payload);
  if (await tx.farm.findUnique({ where: { id: d.id } })) throw new Rejected('id_conflict');
  await tx.farm.create({ data: { id: d.id, tenantId, name: d.name.trim(), place: d.place } });
  await logChange(tx, tenantId, 'farm', d.id);
  return APPLIED;
}

export async function pondCreate({ tx, tenantId }: OpContext, payload: unknown): Promise<Outcome> {
  const d = parse(PondCreate, payload);
  if (!(await tx.farm.findFirst({ where: { id: d.farmId, deletedAt: null } }))) throw new Rejected('unknown_farm');
  if (await tx.pond.findUnique({ where: { id: d.id } })) throw new Rejected('id_conflict');
  await tx.pond.create({ data: { ...d, name: d.name.trim(), tenantId } });
  await logChange(tx, tenantId, 'pond', d.id);
  return APPLIED;
}
