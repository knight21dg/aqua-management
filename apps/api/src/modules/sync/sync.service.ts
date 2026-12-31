import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { bannedProduct } from '@aquaflow/farm';
import { Auth } from '../../shared/access';
import { audit } from '../../shared/audit';
import { lockTenant } from '../../shared/change-log';
import { alwaysFails, hasNul, OpContext, Outcome, Rejected } from '../../shared/operation';
import { packOfOperation } from '../../shared/packs';
import { PrismaService } from '../../shared/prisma.service';
import { withTenant } from '../../shared/tenancy';
import { AlertDelivery } from '../alerts/alert.delivery';
import { alertAck } from '../alerts/alert.ops';
import { packsFor } from '../company/company.packs';
import { cropClose, cropRecost, cropReopen, cropStart, cropStock } from '../crop/crop.ops';
import { recordAccept, recordCreate, recordVoid } from '../entries/entry.ops';
import { farmCreate, farmUpdate, pondCreate, pondUpdate } from '../farm/farm.ops';
import { settingsSave } from '../farm/settings.ops';
import { moneyAccept, moneyBuyer, moneyCreate, moneyPrice, moneySplit, moneyUnsplit, moneyVoid } from '../finance/money.ops';
import { dealerCreate, productCreate, productUpdate } from '../inventory/inventory.ops';
import { partyCreate, partyHide, partyShow, partyUpdate } from '../party/party.ops';
import { planRemove, planSave, recordReject, recordVerify } from '../tasks/task.ops';
import { visitClose, visitDone, visitExtend, visitors, visitPlan } from '../visits/visit.ops';
import { allowed } from './authorize';
import { visibleRows } from './visible';
import { toWire } from './wire';

type Handler = (context: OpContext, data: unknown) => Promise<Outcome>;

/** Who may send each is in authorize.ts. */
export const OPERATIONS: Record<string, Handler> = {
  'farm.create': farmCreate,
  'pond.create': pondCreate,
  'farm.update': farmUpdate,
  'pond.update': pondUpdate,
  'product.update': productUpdate,
  'settings.save': settingsSave,
  'crop.start': cropStart,
  'crop.stock': cropStock,
  'crop.close': cropClose,
  'crop.recost': cropRecost,
  'crop.reopen': cropReopen,
  'record.create': recordCreate,
  'record.void': recordVoid,
  'record.accept': recordAccept,
  'money.create': moneyCreate,
  'money.price': moneyPrice,
  'money.void': moneyVoid,
  'money.accept': moneyAccept,
  'money.buyer': moneyBuyer,
  'money.split': moneySplit,
  'money.unsplit': moneyUnsplit,
  'product.create': productCreate,
  'dealer.create': dealerCreate,
  'party.create': partyCreate,
  'party.update': partyUpdate,
  'party.hide': partyHide,
  'party.show': partyShow,
  'plan.save': planSave,
  'plan.remove': planRemove,
  'record.verify': recordVerify,
  'record.reject': recordReject,
  'alert.ack': alertAck,
  'visit.plan': visitPlan,
  'visit.done': visitDone,
  'visit.extend': visitExtend,
  'visit.close': visitClose,
};

/**
 * Kept in the audit log, besides anything that carries a price or replaces another entry: money, set-up,
 * water limits, task plans and pond visits, removals, decisions on held entries, and who saw an alert.
 */
const AUDITED =
  /^((money|party|alert|crop|farm|pond|product|dealer|settings|plan|visit)\.|record\.(void|accept|reject|verify))/;

/** New entries that are kept too: a count changes what the books say is in the store, a report what may be sold. */
const kept = (op: Operation) => ['count', 'lab'].includes((op.data as { type?: string } | null)?.type ?? '');

/** The banned substance this entry puts into a pond. It is saved, because hiding it would be worse, and always audited. */
async function bannedUse(tx: Prisma.TransactionClient, op: Operation): Promise<string | null> {
  const { type, data } = (op.data ?? {}) as { type?: unknown; data?: { productId?: string } };
  if (op.type !== 'record.create' || (type !== 'treatment' && type !== 'issue') || !data?.productId) return null;
  return bannedProduct((await tx.product.findUnique({ where: { id: data.productId } })) ?? undefined);
}

export interface Operation {
  opId: string;
  type: string;
  data: unknown;
}

const PAGE = 500;

type Member = NonNullable<Auth['tenant']>;

@Injectable()
export class SyncService {
  private readonly logger = new Logger('Sync');

  constructor(
    private readonly prisma: PrismaService,
    private readonly alerts: AlertDelivery,
  ) {}

  /** Applies operations in order, each in its own transaction. */
  async push(me: Member, userId: string, ops: Operation[]) {
    const results = [];
    for (const op of ops) {
      results.push({ opId: op.opId, ...(await this.applyOnce(me, userId, op)) });
    }
    this.alerts.start(me.tenantId);
    return { results };
  }

  private async applyOnce(me: Member, userId: string, op: Operation): Promise<Outcome & { repeat?: boolean }> {
    const tenantId = me.tenantId;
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
        const may = handler ? await allowed(tx, me, userId, op.type, op.data) : null;
        if (hasNul(op.data)) throw new Rejected('invalid', ['data']);
        if (!handler || may === null) throw new Rejected('unknown_operation');
        if (!may) throw new Rejected('forbidden');
        const company = await tx.tenant.findUniqueOrThrow({ where: { id: tenantId } });
        const pack = packOfOperation(op.type, op.data);
        if (!(await packsFor(tx, company)).some((p) => p.pack === pack && p.on)) throw new Rejected('pack_off');
        const outcome = await handler({ tx, tenantId, userId }, op.data);
        const { money, supersedesId } = (op.data ?? {}) as { money?: unknown; supersedesId?: unknown };
        const banned = await bannedUse(tx, op);
        if (banned || kept(op) || money !== undefined || supersedesId !== undefined || AUDITED.test(op.type)) {
          await audit(tx, tenantId, userId, op.type, { data: op.data, outcome: outcome.status, ...(banned ? { banned } : {}) });
        }
        return outcome;
      });
    } catch (error) {
      let rejection: Outcome;
      if (error instanceof Rejected) {
        rejection = { status: 'rejected', reason: error.reason, fields: error.fields };
      } else if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2003'].includes(error.code)) {
        // For example an id already used by another company.
        this.logger.warn(`Operation rejected by a database constraint (${error.code})`);
        rejection = { status: 'rejected', reason: 'conflict' };
      } else if (alwaysFails(error)) {
        // Sending it again would hold back every later entry on the phone. It is rejected and stays visible there.
        const { name, code } = error as { name: string; code?: string };
        this.logger.error(`Operation ${op.opId} (${op.type}) cannot be applied: ${name} ${code ?? ''}`);
        rejection = { status: 'rejected', reason: 'server_error' };
      } else {
        // Possibly temporary: fail the request so that the phone sends it again.
        throw error;
      }
      // The failed transaction wrote nothing; remember the answer in a new one.
      return attempt(async () => rejection);
    }
  }

  /**
   * Current state of everything that changed after the cursor, oldest change first, as far as this person
   * may see it. `access.key` changes when their role or scope does; the phone then starts again from zero,
   * so that it drops what it may no longer hold and receives what it newly may (G-24).
   */
  pull(me: Member, userId: string, cursor: number) {
    return withTenant(this.prisma, me.tenantId, async (tx) => {
      const log = await tx.changeLog.findMany({
        where: { tenantId: me.tenantId, seq: { gt: cursor } },
        orderBy: { seq: 'asc' },
        take: PAGE,
      });
      // One entry per entity, in the order of first appearance, so parents come before children.
      const wanted = new Map(log.map((c) => [`${c.entity}:${c.entityId}`, c]));
      const ids = (entity: string) => [...wanted.values()].filter((c) => c.entity === entity).map((c) => c.entityId);
      const rows = await visibleRows(tx, me, userId, await toWire(tx, ids));
      return {
        access: {
          role: me.role,
          permissions: me.permissions,
          // The leading number goes up when rows gain a field, so that phones fetch what they already hold again.
          key: `2|${me.permissions.join(' ')}|${me.scope.key()}`,
        },
        changes: [...wanted].flatMap(([key, c]) => {
          const data = rows.get(key);
          return data ? [{ entity: c.entity, data }] : [];
        }),
        cursor: log.length ? Number(log[log.length - 1]!.seq) : cursor,
        more: log.length === PAGE,
        // Kept by the phone, so that a visit can be planned without network.
        ...(me.permissions.includes('visit.manage') ? { visitors: await visitors(tx, me.tenantId, me.scope) } : {}),
      };
    });
  }
}
