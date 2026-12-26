import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Length,
  Max,
  Min,
} from 'class-validator';

/** Payload of each daily record type. Weights are grams, money is paise. */

export class FeedData {
  @IsInt() @Min(1) @Max(8) mealNo!: number;
  @IsInt() @Min(1) @Max(10_000_000) quantityG!: number;
  @IsOptional() @IsString() @Length(1, 60) brand?: string;
  /** When given, the feed is taken from stock. */
  @IsOptional() @IsUUID() productId?: string;
}

export class CheckTrayData {
  @IsInt() @Min(1) @Max(8) mealNo!: number;
  @IsIn(['empty', 'some', 'much']) result!: string;
}

export class WaterData {
  @IsIn(['morning', 'evening', 'other']) session!: string;
  @IsOptional() @IsNumber() @Min(0) @Max(30) doMgL?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(14) ph?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(50) tempC?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(60) salinityPpt?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100) ammoniaMgL?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100) nitriteMgL?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(1000) alkalinityMgL?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(500) transparencyCm?: number;
  @IsOptional() @IsString() @Length(1, 40) colour?: string;
}

export const WATER_VALUES = [
  'doMgL',
  'ph',
  'tempC',
  'salinityPpt',
  'ammoniaMgL',
  'nitriteMgL',
  'alkalinityMgL',
  'transparencyCm',
  'colour',
] as const;

export class MortalityData {
  /** Zero records that the pond was checked and none were found. */
  @IsInt() @Min(0) @Max(100_000_000) count!: number;
  @IsOptional() @IsString() @Length(1, 500) symptoms?: string;
}

export class SamplingData {
  @IsInt() @Min(1) @Max(100_000) count!: number;
  @IsInt() @Min(1) @Max(10_000_000) totalWeightG!: number;
}

export class HarvestData {
  @IsInt() @Min(1) @Max(1_000_000_000) weightG!: number;
  @IsNumber() @Min(1) @Max(10_000) countPerKg!: number;
  @IsBoolean() final!: boolean;
  @IsOptional() @IsString() @Length(1, 100) buyer?: string;
}

export class SurvivalData {
  @IsInt() @Min(0) @Max(10_000) survivalBp!: number;
}

const MAX_QUANTITY = 1_000_000_000;

/** Stock coming into a farm's store. Quantities are thousandths of the product's unit. */
export class ReceiptData {
  @IsUUID() productId!: string;
  @IsInt() @Min(1) @Max(MAX_QUANTITY) quantity!: number;
  @IsOptional() @IsString() @Length(1, 40) batchNo?: string;
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) expiryDate?: string;
}

export const COUNT_REASONS = ['missed_entry', 'spoiled', 'lost', 'other'];

/** What was found when a product in a farm's store was counted, and why it differs from the entries (INV-07). */
export class CountData {
  @IsUUID() productId!: string;
  @IsInt() @Min(0) @Max(MAX_QUANTITY) quantity!: number;
  @IsOptional() @IsIn(COUNT_REASONS) reason?: string;
  @IsOptional() @IsString() @Length(1, 200) note?: string;
}

/** Stock given to a pond other than as feed or a treatment. */
export class IssueData {
  @IsUUID() productId!: string;
  @IsInt() @Min(1) @Max(MAX_QUANTITY) quantity!: number;
  @IsOptional() @IsString() @Length(1, 200) note?: string;
}

/** A medicine, mineral or probiotic dose (OPS-07). */
export class TreatmentData {
  @IsUUID() productId!: string;
  @IsInt() @Min(1) @Max(MAX_QUANTITY) quantity!: number;
  @IsInt() @Min(0) @Max(365) withdrawalDays!: number;
  @IsOptional() @IsString() @Length(1, 200) reason?: string;
}

/** What a laboratory reported on a crop's shrimp or water. The date is the day the sample was taken. */
export class LabData {
  @IsIn(['antibiotic', 'disease', 'water', 'other']) test!: string;
  @IsIn(['clear', 'found']) result!: string;
  /** What was found; needed when something was. */
  @IsOptional() @IsString() @Length(1, 200) found?: string;
  @IsOptional() @IsString() @Length(1, 100) lab?: string;
  @IsOptional() @IsString() @Length(1, 60) reportNo?: string;
}

/** Why a task was not done in time, in the worker's words. */
export class DelayData {
  @IsUUID() planId!: string;
  @IsString() @Length(1, 200) reason!: string;
}
