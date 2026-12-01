import { Controller, Get } from '@nestjs/common';
import { Public } from '../shared/access';

/** Liveness only: does not check the database. */
@Public()
@Controller('health')
export class HealthController {
  @Get()
  check() {
    return { status: 'ok' };
  }
}
