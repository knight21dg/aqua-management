import { Controller, Get } from '@nestjs/common';
import { Auth, CurrentAuth, RequirePermission } from '../../shared/access';
import { FarmService } from './farm.service';

@Controller('farms')
export class FarmController {
  constructor(private readonly farms: FarmService) {}

  // Owner only until member scopes exist, so nobody sees farms outside their scope.
  // Not paginated yet.
  @RequirePermission('farm.manage')
  @Get()
  list(@CurrentAuth() me: Auth) {
    return this.farms.list(me.tenant!.tenantId);
  }
}
