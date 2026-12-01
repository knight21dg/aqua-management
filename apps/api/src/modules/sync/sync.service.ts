import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Permission } from '../../shared/access';
import { lockTenant } from '../../shared/change-log';
import { OpContext, Outcome, Rejected } from '../../shared/operation';
import { PrismaService } from '../../shared/prisma.service';
import { withTenant } from '../../shared/tenancy';
import { cropClose, cropStart, cropStock } from '../crop/crop.ops';
import { recordAccept, recordCreate, recordVoid } from '../entries/entry.ops';
import { farmCreate, pondCreate } from '../farm/farm.ops';
import { settingsSave } from '../farm/settings.ops';
import { moneyAccept, moneyCreate, moneyVoid } from '../finance/money.ops';
import { dealerCreate, productCreate } from '../inventory/inventory.ops';
import { toWire } from './wire';

type Handler = (context: OpContext, data: unknown) => Promise<Outcome>;

export const OPERATIONS: Record<string, { permission: Permission; apply: Handler }> = {
  'farm.create': { permission: 'farm.manage', apply: farmCreate },
  'pond.create': { permission: 'farm.manage', apply: pondCreate },
  'settings.save': { permission: 'farm.manage', apply: settingsSave },
  'crop.start': { permission: 'crop.manage', apply: cropStart },
  'crop.stock': { permission: 'crop.manage', apply: cropStock },
  'crop.close': { permission: 'crop.manage', apply: cropClose },
  'record.create': { permission: 'entry.create', apply: recordCreate },
  'record.void': { permission: 'crop.manage', apply: recordVoid },
  'record.accept': { permission: 'crop.manage', apply: recordAccept },
  'money.create': { permission: 'money.edit', apply: moneyCreate },
  'money.void': { permission: 'money.edit', apply: moneyVoid },
  'money.accept': { permission: 'money.edit', apply: moneyAccept },
  'product.create': { permission: 'stock.manage', apply: productCreate },
  'dealer.create': { permission: 'money.edit', apply: dealerCreate },
};

export interface Operation {
  opId: string;
  type: string;
  data: unknown;
}

const PAGE = 500;

@Injectable()
export class SyncService {
  private readonly logger = new Logger('Sync');

  constructor(private readonly prisma: PrismaService) {}

  /** Applies operations in order, each in its own transaction. */
  async push(tenantId: string, userId: string, permissions: readonly Permission[], ops: Operation[]) {
    const results = [];
    for (const op of ops) {
      results.push({ opId: op.opId, ...(await this.applyOnce(tenantId, userId, permissions, op)) });
    }
    return { results };
  }

  private async applyOnce(
    tenantId: string,
    userId: string,
    permissions: readonly Permission[],
    op: Operation,
  ): Promise<Outcome & { repeat?: boolean }> {
    const attempt = (work: (tx: Prisma.TransactionClient) => Promise<Outcome>) =>
      withTenant(this.prisma, tenantId, async (tx) => {
        await lockTenant(tx, tenantId);
        const seen = await tx.appliedOp.findUnique({ where: { tenantId_opId: { tenantId, opId: op.opId } } });
        if (seen) return { ...(seen.result as unknown as Outcome), repeat: true };
        const outcome = await work(tx);
        await tx.appliedOp.create({
          data: { tenantId, opId: op.opId, result: { ...outcome } as Prisma.InputJsonObject },
        });
        return outcome;
      });

    try {
      return await attempt(async (tx) => {
        const handler = Object.hasOwn(OPERATIONS, op.type) ? OPERATIONS[op.type] : undefined;
        if (!handler) throw new Rejected('unknown_operation');
        const money = (op.data as { money?: unknown } | null)?.money !== undefined;
        if (!permissions.includes(handler.permission) || (money && !permissions.includes('money.edit'))) {
          throw new Rejected('forbidden');
        }
        return handler.apply({ tx, tenantId, userId }, op.data);
      });
    } catch (error) {
      let rejection: Outcome;
      if (error instanceof Rejected) {
        rejection = { status: 'rejected', reason: error.reason, fields: error.fields };
      } else if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2003'].includes(error.code)) {
        // For example an id already used by another company.
        this.logger.warn(`Operation rejected by a database constraint (${error.code})`);
        rejection = { status: 'rejected', reason: 'conflict' };
      } else {
        // Possibly temporary: fail the request so that the phone sends it again.
        throw error;
      }
      // The failed transaction wrote nothing; remember the answer in a new one.
      return attempt(async () => rejection);
    }
  }

  /** Current state of everything that changed after the cursor, oldest change first. */
  pull(tenantId: string, permissions: readonly Permission[], cursor: number) {
    return withTenant(this.prisma, tenantId, async (tx) => {
      const log = await tx.changeLog.findMany({
        where: { tenantId, seq: { gt: cursor } },
        orderBy: { seq: 'asc' },
        take: PAGE,
      });
      const financial = ['money', 'dealer'];
      const visible = log.filter((c) => !financial.includes(c.entity) || permissions.includes('money.view'));
      // One entry per entity, in the order of first appearance, so parents come before children.
      const wanted = new Map(visible.map((c) => [`${c.entity}:${c.entityId}`, c]));
      const ids = (entity: string) => [...wanted.values()].filter((c) => c.entity === entity).map((c) => c.entityId);
      const rows = await toWire(tx, ids);
      return {
        changes: [...wanted].flatMap(([key, c]) => {
          const data = rows.get(key);
          return data ? [{ entity: c.entity, data }] : [];
        }),
        cursor: log.length ? Number(log[log.length - 1]!.seq) : cursor,
        more: log.length === PAGE,
      };
    });
  }
}
