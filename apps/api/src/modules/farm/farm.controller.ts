import { Controller, Get } from '@nestjs/common';
import { Auth, CurrentAuth, RequirePack, RequirePermission } from '../../shared/access';
import { FarmService } from './farm.service';

@Controller('farms')
export class FarmController {
  constructor(private readonly farms: FarmService) {}

  // Not paginated yet.
  @RequirePermission('farm.view')
  @RequirePack('farm_shrimp')
  @Get()
  list(@CurrentAuth() me: Auth) {
    return this.farms.list(me.tenant!.tenantId, me.tenant!.scope);
  }
}
