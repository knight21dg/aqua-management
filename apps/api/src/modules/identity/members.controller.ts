import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { Auth, CurrentAuth, RequirePermission, SignedIn } from '../../shared/access';
import { InviteDto, MemberDto } from './members.dto';
import { MembersService } from './members.service';

@Controller()
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @RequirePermission('staff.manage')
  @Get('roles')
  roles(@CurrentAuth() me: Auth) {
    return this.members.roles(me.tenant!);
  }

  @RequirePermission('staff.manage')
  @Get('members')
  list(@CurrentAuth() me: Auth) {
    return this.members.list(me.tenant!);
  }

  @RequirePermission('staff.manage')
  @Patch('members/:id')
  @HttpCode(204)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() body: MemberDto, @CurrentAuth() me: Auth) {
    return this.members.update(me.tenant!, me.userId, id, body);
  }

  @RequirePermission('staff.manage')
  @Delete('members/:id')
  @HttpCode(204)
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentAuth() me: Auth) {
    return this.members.remove(me.tenant!, me.userId, id);
  }

  @RequirePermission('staff.manage')
  @Post('invites')
  invite(@Body() body: InviteDto, @CurrentAuth() me: Auth) {
    return this.members.invite(me.tenant!, me.userId, body);
  }

  @RequirePermission('staff.manage')
  @Delete('invites/:id')
  @HttpCode(204)
  cancel(@Param('id', ParseUUIDPipe) id: string, @CurrentAuth() me: Auth) {
    return this.members.cancelInvite(me.tenant!, me.userId, id);
  }

  @SignedIn()
  @Post('me/invites/:id/accept')
  @HttpCode(200)
  accept(@Param('id', ParseUUIDPipe) id: string, @CurrentAuth() me: Auth) {
    return this.members.accept(me.userId, id);
  }

  @RequirePermission('audit.view')
  @Get('audit')
  audit(@CurrentAuth() me: Auth) {
    return this.members.auditLog(me.tenant!);
  }
}
