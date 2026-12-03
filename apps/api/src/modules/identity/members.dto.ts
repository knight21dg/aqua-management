import { Transform, Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsOptional, IsString, IsUUID, Length, Matches, ValidateNested } from 'class-validator';
import { normaliseMobile } from './auth.dto';

class ScopeDto {
  @IsIn(['company', 'farm', 'pond'])
  kind!: string;

  @IsOptional()
  @IsUUID()
  targetId?: string;
}

export class MemberDto {
  @IsString()
  @Length(1, 40)
  role!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => ScopeDto)
  scopes!: ScopeDto[];
}

export class InviteDto extends MemberDto {
  @Transform(({ value }) => normaliseMobile(value))
  @IsString()
  @Matches(/^\+91[6-9]\d{9}$/)
  mobile!: string;
}
