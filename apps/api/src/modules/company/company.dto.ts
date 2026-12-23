import { ArrayMinSize, ArrayUnique, IsArray, IsBoolean, IsIn, IsOptional, IsString, Length, Matches } from 'class-validator';
import { BUSINESS_TYPES, BusinessType, PACKS, Pack } from '../../shared/packs';

export class PackSwitchDto {
  @IsIn(PACKS)
  pack!: Pack;

  @IsBoolean()
  enabled!: boolean;
}

export class BusinessTypesDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsIn(BUSINESS_TYPES, { each: true })
  businessTypes!: BusinessType[];
}

export class BranchDto {
  @IsString()
  @Length(1, 100)
  @Matches(/\S/)
  name!: string;
}

export class CompanyNameDto {
  @IsString()
  @Length(1, 100)
  @Matches(/\S/)
  name!: string;
}

export class AdminCompanyDto {
  @IsOptional()
  @IsIn(['free', 'standard', 'pro', 'dealer'])
  plan?: string;

  @IsOptional()
  @IsBoolean()
  suspended?: boolean;
}

export class AdminPackDto extends PackSwitchDto {
  @IsBoolean()
  locked!: boolean;
}
