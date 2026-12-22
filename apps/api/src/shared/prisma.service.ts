import { Inject, Injectable, OnApplicationShutdown } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { CONFIG, Config } from './config';

/** Connects as the restricted application role. Tenant tables are reachable only through withTenant. */
@Injectable()
export class PrismaService extends PrismaClient implements OnApplicationShutdown {
  constructor(@Inject(CONFIG) config: Config) {
    // Prisma's default of 5 seconds is too short for work that grows with a farm's history, such as closing a crop.
    super({ datasourceUrl: config.databaseUrl, transactionOptions: { maxWait: 5_000, timeout: 20_000 } });
  }

  async onApplicationShutdown() {
    await this.$disconnect();
  }
}
