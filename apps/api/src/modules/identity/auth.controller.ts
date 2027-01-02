import { Body, Controller, Delete, Get, HttpCode, Ip, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { Auth, CurrentAuth, Public, SignedIn } from '../../shared/access';
import { NameDto, RefreshDto, SendOtpDto, SwitchTenantDto, VerifyOtpDto } from './auth.dto';
import { AuthService } from './auth.service';
import { OtpService } from './otp.service';

@Controller()
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly otp: OtpService,
  ) {}

  /** The reply is the same whether or not the number has an account. */
  @Public()
  @Post('auth/otp/send')
  @HttpCode(202)
  async send(@Body() body: SendOtpDto, @Ip() ip: string) {
    await this.otp.send(body.mobile, ip);
    return { sent: true };
  }

  @Public()
  @Post('auth/otp/verify')
  @HttpCode(200)
  verify(@Body() body: VerifyOtpDto) {
    return this.auth.verify(body.mobile, body.code, body.deviceId);
  }

  @Public()
  @Post('auth/refresh')
  @HttpCode(200)
  refresh(@Body() body: RefreshDto) {
    return this.auth.refresh(body.refreshToken, body.tenantId);
  }

  @SignedIn()
  @Post('auth/tenants/switch')
  @HttpCode(200)
  switchTenant(@Body() body: SwitchTenantDto, @CurrentAuth() me: Auth) {
    return this.auth.switchTenant(me.userId, me.sessionId, body.tenantId);
  }

  @SignedIn()
  @Post('auth/logout')
  @HttpCode(204)
  logout(@CurrentAuth() me: Auth) {
    return this.auth.logout(me.sessionId);
  }

  @SignedIn()
  @Post('auth/logout-all')
  @HttpCode(204)
  logoutAll(@CurrentAuth() me: Auth) {
    return this.auth.logoutEverywhere(me.userId);
  }

  @SignedIn()
  @Get('me')
  me(@CurrentAuth() me: Auth) {
    return this.auth.profile(me.userId);
  }

  @SignedIn()
  @Get('me/devices')
  async devices(@CurrentAuth() me: Auth) {
    return { devices: await this.auth.devices(me.userId, me.sessionId) };
  }

  /** Only a device of their own: another person's is not found. */
  @SignedIn()
  @Delete('me/devices/:id')
  @HttpCode(204)
  signOutDevice(@Param('id', ParseUUIDPipe) id: string, @CurrentAuth() me: Auth) {
    return this.auth.signOutDevice(me.userId, id);
  }

  /** A person names only themself. */
  @SignedIn()
  @Patch('me')
  @HttpCode(204)
  rename(@Body() body: NameDto, @CurrentAuth() me: Auth) {
    return this.auth.rename(me.userId, body.name);
  }
}
