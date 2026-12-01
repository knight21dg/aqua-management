import { Inject, Injectable, OnApplicationShutdown } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { CONFIG, Config } from './config';

/** Connects as the restricted application role. Tenant tables are reachable only through withTenant. */
@Injectable()
export class PrismaService extends PrismaClient implements OnApplicationShutdown {
  constructor(@Inject(CONFIG) config: Config) {
    super({ datasourceUrl: config.databaseUrl });
  }

  async onApplicationShutdown() {
    await this.$disconnect();
  }
}
