import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Auth } from '../../shared/access';
import { audit } from '../../shared/audit';
import { lockTenant } from '../../shared/change-log';
import { AppError } from '../../shared/errors';
import { BusinessType, Pack, packsOf } from '../../shared/packs';
import { PrismaService } from '../../shared/prisma.service';
import { withTenant } from '../../shared/tenancy';
import { packsFor } from './company.packs';

type Tx = Prisma.TransactionClient;
type Tenant = NonNullable<Auth['tenant']>;

@Injectable()
export class CompanyService {
  constructor(private readonly prisma: PrismaService) {}

  /** What the app and the website need to decide what to show. */
  view(me: Tenant) {
    return withTenant(this.prisma, me.tenantId, async (tx) => {
      const company = await tx.tenant.findUniqueOrThrow({ where: { id: me.tenantId } });
      const branches = await tx.branch.findMany({ where: { deletedAt: null }, orderBy: { createdAt: 'asc' } });
      return {
        id: company.id,
        name: company.name,
        businessTypes: company.businessTypes,
        plan: company.plan,
        packs: await packsFor(tx, company),
        branches: branches.map((b) => ({ id: b.id, name: b.name })),
        role: me.role,
        permissions: me.permissions,
      };
    });
  }

  rename(me: Tenant, userId: string, name: string) {
    return this.change(me, async (tx) => {
      await tx.tenant.update({ where: { id: me.tenantId }, data: { name: name.trim() } });
      await audit(tx, me.tenantId, userId, 'company.name', { name: name.trim() });
    });
  }

  switchPack(me: Tenant, userId: string, pack: Pack, enabled: boolean) {
    return this.change(me, async (tx, company) => {
      const state = (await packsFor(tx, company)).find((p) => p.pack === pack)!;
      if (state.locked) throw new AppError('PACK_LOCKED');
      if (enabled && !state.built) throw new AppError('PACK_UNAVAILABLE');
      await store(tx, me.tenantId, pack, enabled);
      await audit(tx, me.tenantId, userId, 'company.pack', { pack, enabled });
    });
  }

  /** A new kind of work switches its pack on. Dropping one leaves packs and data as they are. */
  setBusinessTypes(me: Tenant, userId: string, businessTypes: BusinessType[]) {
    return this.change(me, async (tx, company) => {
      const before = await packsFor(tx, company);
      const had = packsOf(company.businessTypes);
      for (const state of before) {
        if (!state.built || state.pack === 'core' || state.locked) continue;
        const added = !had.includes(state.pack) && packsOf(businessTypes).includes(state.pack);
        // Written down, so that dropping a kind of work does not silently switch its pack off.
        if (added) await store(tx, me.tenantId, state.pack, true);
        else if (had.includes(state.pack)) await store(tx, me.tenantId, state.pack, state.on);
      }
      await tx.tenant.update({ where: { id: me.tenantId }, data: { businessTypes } });
      await audit(tx, me.tenantId, userId, 'company.business-types', { businessTypes });
    });
  }

  addBranch(me: Tenant, userId: string, name: string) {
    return this.change(me, async (tx) => {
      const branch = await tx.branch.create({ data: { tenantId: me.tenantId, name: name.trim() } });
      await audit(tx, me.tenantId, userId, 'company.branch', { id: branch.id, name: branch.name });
      return { id: branch.id };
    });
  }

  private change<T>(me: Tenant, work: (tx: Tx, company: { id: string; businessTypes: string[] }) => Promise<T>) {
    return withTenant(this.prisma, me.tenantId, async (tx) => {
      await lockTenant(tx, me.tenantId);
      return work(tx, await tx.tenant.findUniqueOrThrow({ where: { id: me.tenantId } }));
    });
  }
}

function store(tx: Tx, tenantId: string, pack: string, enabled: boolean) {
  return tx.companyPack.upsert({
    where: { tenantId_pack: { tenantId, pack } },
    create: { tenantId, pack, enabled, locked: false },
    update: { enabled },
  });
}
