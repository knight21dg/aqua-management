import { Body, Controller, Get, HttpCode, Patch, Post, Put } from '@nestjs/common';
import { Auth, CurrentAuth, Member, RequirePermission } from '../../shared/access';
import { BranchDto, BusinessTypesDto, CompanyNameDto, PackSwitchDto } from './company.dto';
import { CompanyService } from './company.service';

@Controller('company')
export class CompanyController {
  constructor(private readonly company: CompanyService) {}

  @Member()
  @Get()
  view(@CurrentAuth() me: Auth) {
    return this.company.view(me.tenant!);
  }

  @RequirePermission('company.manage')
  @Patch()
  @HttpCode(204)
  rename(@Body() body: CompanyNameDto, @CurrentAuth() me: Auth) {
    return this.company.rename(me.tenant!, me.userId, body.name);
  }

  @RequirePermission('company.manage')
  @Post('packs')
  @HttpCode(204)
  switchPack(@Body() body: PackSwitchDto, @CurrentAuth() me: Auth) {
    return this.company.switchPack(me.tenant!, me.userId, body.pack, body.enabled);
  }

  @RequirePermission('company.manage')
  @Put('business-types')
  @HttpCode(204)
  businessTypes(@Body() body: BusinessTypesDto, @CurrentAuth() me: Auth) {
    return this.company.setBusinessTypes(me.tenant!, me.userId, body.businessTypes);
  }

  @RequirePermission('company.manage')
  @Post('branches')
  branch(@Body() body: BranchDto, @CurrentAuth() me: Auth) {
    return this.company.addBranch(me.tenant!, me.userId, body.name);
  }
}
