import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { BUSINESS_TYPES, BusinessType, FARM_TYPES } from '../../shared/packs';

const NOT_BLANK = /\S/;

export class PondDto {
  @IsOptional()
  @IsString()
  @Length(1, 60)
  @Matches(NOT_BLANK)
  name?: string;

  /** Square metres; the app converts from acres or cents. Upper bound is 100 hectares. */
  @IsNumber({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false })
  @Min(1)
  @Max(1_000_000)
  areaM2!: number;
}

/** True when the new company starts with a farm. Phones that send no types are shrimp farms. */
export const startsWithFarm = (types: unknown) =>
  !Array.isArray(types) || types.some((t) => (FARM_TYPES as readonly unknown[]).includes(t));

export class SignupDto {
  @IsString()
  @Length(1, 100)
  @Matches(NOT_BLANK)
  companyName!: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsIn(BUSINESS_TYPES, { each: true })
  businessTypes?: BusinessType[];

  @ValidateIf((o: SignupDto) => startsWithFarm(o.businessTypes))
  @IsString()
  @Length(1, 100)
  @Matches(NOT_BLANK)
  farmName?: string;

  @IsOptional()
  @IsIn(['vannamei', 'black_tiger'])
  species?: string;

  @IsOptional()
  @IsIn(['te', 'en', 'hi'])
  language?: string;

  @ValidateIf((o: SignupDto) => startsWithFarm(o.businessTypes))
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => PondDto)
  ponds?: PondDto[];
}
