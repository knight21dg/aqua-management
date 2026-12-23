import { Transform } from 'class-transformer';
import { IsOptional, IsString, IsUUID, Length, Matches } from 'class-validator';

/** Accepts a 10-digit Indian mobile number, with or without +91 or spaces; stores +91XXXXXXXXXX. */
export function normaliseMobile(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const match = /^(?:\+91)?([6-9]\d{9})$/.exec(value.replace(/[\s-]/g, ''));
  return match ? `+91${match[1]}` : value;
}

class MobileDto {
  @Transform(({ value }) => normaliseMobile(value))
  @IsString()
  @Matches(/^\+91[6-9]\d{9}$/)
  mobile!: string;
}

export class SendOtpDto extends MobileDto {}

export class VerifyOtpDto extends MobileDto {
  @IsString()
  @Matches(/^\d{6}$/)
  code!: string;

  @IsString()
  @Length(8, 100)
  deviceId!: string;
}

export class RefreshDto {
  @IsString()
  @Length(20, 100)
  refreshToken!: string;

  /** The company to continue in. Membership is checked on the server. */
  @IsOptional()
  @IsUUID()
  tenantId?: string;
}

export class SwitchTenantDto {
  @IsUUID()
  tenantId!: string;
}

export class NameDto {
  @IsString()
  @Length(1, 80)
  @Matches(/\S/)
  name!: string;
}
