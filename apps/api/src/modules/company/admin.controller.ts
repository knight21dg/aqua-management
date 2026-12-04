import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { Auth, CurrentAuth, PlatformAdminOnly } from '../../shared/access';
import { AdminService } from './admin.service';
import { AdminCompanyDto, AdminPackDto } from './company.dto';

@PlatformAdminOnly()
@Controller('admin/companies')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get()
  list(@CurrentAuth() me: Auth) {
    return this.admin.companies(me.userId);
  }

  @Post(':id')
  @HttpCode(204)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() body: AdminCompanyDto, @CurrentAuth() me: Auth) {
    return this.admin.update(me.userId, id, body);
  }

  @Post(':id/packs')
  @HttpCode(204)
  pack(@Param('id', ParseUUIDPipe) id: string, @Body() body: AdminPackDto, @CurrentAuth() me: Auth) {
    return this.admin.setPack(me.userId, id, body);
  }
}
