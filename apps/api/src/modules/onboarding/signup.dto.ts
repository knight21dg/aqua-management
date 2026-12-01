import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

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

export class SignupDto {
  @IsString()
  @Length(1, 100)
  @Matches(NOT_BLANK)
  companyName!: string;

  @IsString()
  @Length(1, 100)
  @Matches(NOT_BLANK)
  farmName!: string;

  @IsOptional()
  @IsIn(['vannamei', 'black_tiger'])
  species?: string;

  @IsOptional()
  @IsIn(['te', 'en', 'hi'])
  language?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => PondDto)
  ponds!: PondDto[];
}
