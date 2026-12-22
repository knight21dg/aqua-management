import { Controller, Get, Logger } from '@nestjs/common';
import { Public } from '../shared/access';
import { AppError } from '../shared/errors';
import { PrismaService } from '../shared/prisma.service';

/** For monitoring: /health says the process answers, /health/ready that it can also reach its database. */
@Public()
@Controller('health')
export class HealthController {
  private readonly logger = new Logger('Health');

  constructor(private readonly prisma: PrismaService) {}

  @Get()
  check() {
    return { status: 'ok' };
  }

  @Get('ready')
  async ready() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch (error) {
      this.logger.error(`Database is unreachable: ${(error as Error).name}`);
      throw new AppError('UNAVAILABLE');
    }
    return { status: 'ok' };
  }
}
