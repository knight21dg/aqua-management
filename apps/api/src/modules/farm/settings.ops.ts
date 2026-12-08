import { Type } from 'class-transformer';
import { IsNumber, IsObject, IsOptional, IsUUID, Matches, Max, Min, ValidateNested } from 'class-validator';
import { logChange } from '../../shared/change-log';
import { APPLIED, OpContext, Outcome, parse, Rejected } from '../../shared/operation';
import { refreshFarmAlerts } from '../alerts/alert.eval';

/** Safe ranges for water readings. A missing value means no alert for that bound. */
class Limits {
  @IsOptional() @IsNumber() @Min(0) @Max(30) doMin?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(30) doCritical?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(14) phMin?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(14) phMax?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(14) phSwing?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(50) tempMin?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(50) tempMax?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(60) salinityMin?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(60) salinityMax?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100) ammoniaMax?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100) nitriteMax?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(1000) alkalinityMin?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(1000) alkalinityMax?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(500) transparencyMin?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(500) transparencyMax?: number;
}

const ORDERED: [keyof Limits, keyof Limits][] = [
  ['doCritical', 'doMin'],
  ['phMin', 'phMax'],
  ['tempMin', 'tempMax'],
  ['salinityMin', 'salinityMax'],
  ['alkalinityMin', 'alkalinityMax'],
  ['transparencyMin', 'transparencyMax'],
];

class SettingsSave {
  @IsUUID() farmId!: string;
  /** Local time of day, HH:MM. Absent means no reminder. */
  @IsOptional() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) reminderTime?: string;
  @IsObject() @ValidateNested() @Type(() => Limits) limits!: Limits;
}

/** The last saved settings win: they are one decision about one farm. */
export async function settingsSave(context: OpContext, payload: unknown): Promise<Outcome> {
  const { tx, tenantId, userId } = context;
  const d = parse(SettingsSave, payload);
  for (const [low, high] of ORDERED) {
    const a = d.limits[low];
    const b = d.limits[high];
    if (a != null && b != null && a > b) throw new Rejected('invalid', [`limits.${low}`]);
  }
  if (!(await tx.farm.findFirst({ where: { id: d.farmId, deletedAt: null } }))) throw new Rejected('unknown_farm');
  const data = { reminderTime: d.reminderTime ?? null, limits: { ...d.limits } };
  await tx.farmSettings.upsert({
    where: { tenantId_farmId: { tenantId, farmId: d.farmId } },
    create: { tenantId, farmId: d.farmId, data, updatedBy: userId },
    update: { data, updatedBy: userId, updatedAt: new Date() },
  });
  await logChange(tx, tenantId, 'settings', d.farmId);
  await refreshFarmAlerts(context, d.farmId);
  return APPLIED;
}
