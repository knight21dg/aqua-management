import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Config } from '../../shared/config';
import { PrismaService } from '../../shared/prisma.service';
import { withTenant } from '../../shared/tenancy';

/** Delivery is replaceable: a WhatsApp business provider implements this. */
export interface AlertSender {
  send(mobile: string, message: string): Promise<void>;
}

export const ALERT_SENDER = Symbol('ALERT_SENDER');

/** An alert older than this is no longer news; it is not sent. */
const STALE_MS = 6 * 3_600_000;
const ATTEMPTS = 3;

/** Development only: prints the message to the server console. */
class ConsoleAlertSender implements AlertSender {
  async send(mobile: string, message: string) {
    console.log(`[dev alert] number ending ${mobile.slice(-4)}: ${message}`);
  }
}

/** Without a provider the server still runs: messages wait in the queue. */
export function alertSenderFromEnv(config: Config, env: NodeJS.ProcessEnv = process.env): AlertSender | null {
  if (!env.ALERT_SENDER) return null;
  if (env.ALERT_SENDER !== 'console') throw new Error(`ALERT_SENDER "${env.ALERT_SENDER}" is not implemented`);
  if (config.nodeEnv !== 'development') throw new Error('The console alert sender is allowed only in development');
  return new ConsoleAlertSender();
}

@Injectable()
export class AlertDelivery implements OnModuleDestroy {
  private readonly logger = new Logger('Alerts');
  private readonly running = new Set<Promise<void>>();

  constructor(
    private readonly prisma: PrismaService,
    @Inject(ALERT_SENDER) private readonly sender: AlertSender | null,
  ) {}

  /** Sends in the background: the caller's request does not wait for messages. */
  start(tenantId: string): void {
    const work: Promise<void> = this.run(tenantId)
      .catch((error: Error) => this.logger.warn(`Alert delivery failed: ${error.name}`))
      .finally(() => this.running.delete(work));
    this.running.add(work);
  }

  /** The database is disconnected only after what is being sent is finished. */
  async onModuleDestroy() {
    await Promise.all(this.running);
  }

  /** Sends what is waiting for one company. Safe to call at any time, also twice at once. */
  async run(tenantId: string): Promise<void> {
    const sender = this.sender;
    if (!sender) return;
    const waiting = await withTenant(this.prisma, tenantId, (tx) =>
      tx.notification.findMany({ where: { status: 'pending' }, orderBy: { createdAt: 'asc' }, take: 50 }),
    );
    for (const n of waiting) {
      const to = await withTenant(this.prisma, tenantId, async (tx) => {
        // Taking an attempt claims the message, so that two runs do not both send it.
        const claimed = await tx.notification.updateMany({
          where: { id: n.id, status: 'pending', attempts: n.attempts },
          data: { attempts: n.attempts + 1 },
        });
        if (!claimed.count) return null;
        const member = await tx.membership.findFirst({ where: { userId: n.userId, revokedAt: null } });
        const user = member ? await tx.user.findUnique({ where: { id: n.userId } }) : null;
        if (user && Date.now() - n.createdAt.getTime() < STALE_MS) return user.mobile;
        await tx.notification.update({ where: { id: n.id }, data: { status: 'failed' } });
        return null;
      });
      if (!to) continue;
      let result: { status: string; sentAt?: Date };
      try {
        await sender.send(to, n.message);
        result = { status: 'sent', sentAt: new Date() };
      } catch (error) {
        this.logger.warn(`An alert message was not sent: ${(error as Error).name}`);
        result = { status: n.attempts + 1 >= ATTEMPTS ? 'failed' : 'pending' };
      }
      await withTenant(this.prisma, tenantId, (tx) => tx.notification.update({ where: { id: n.id }, data: result }));
    }
  }
}
