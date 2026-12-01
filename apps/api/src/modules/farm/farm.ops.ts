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
