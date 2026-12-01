import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';

/** Payload of each daily record type. Weights are grams, money is paise. */

export class FeedData {
  @IsInt() @Min(1) @Max(8) mealNo!: number;
  @IsInt() @Min(1) @Max(10_000_000) quantityG!: number;
  @IsOptional() @IsString() @Length(1, 60) brand?: string;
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
  @IsInt() @Min(1) @Max(100_000_000) count!: number;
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
