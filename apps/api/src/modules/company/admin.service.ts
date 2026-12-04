import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { audit } from '../../shared/audit';
import { lockTenant } from '../../shared/change-log';
import { AppError } from '../../shared/errors';
import { BUILT } from '../../shared/packs';
import { PrismaService } from '../../shared/prisma.service';
import { withTenant, withUser } from '../../shared/tenancy';
import { AdminCompanyDto, AdminPackDto } from './company.dto';
import { packsFor } from './company.packs';

/**
 * Knight21's view of the companies: who they are, their plan and their packs. It reads no company's farm or
 * money records. Every change is written to that company's own audit log.
 */
@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async companies(adminId: string) {
    const all = await withUser(this.prisma, adminId, (tx) => tx.tenant.findMany({ orderBy: { createdAt: 'asc' } }));
    const companies = [];
    for (const company of all) {
      companies.push(
        await withTenant(this.prisma, company.id, async (tx) => ({
          id: company.id,
          name: company.name,
          createdAt: company.createdAt.toISOString(),
          businessTypes: company.businessTypes,
          plan: company.plan,
          suspended: company.suspendedAt !== null,
          people: await tx.membership.count({ where: { revokedAt: null } }),
          packs: await packsFor(tx, company),
        })),
      );
    }
    return { companies };
  }

  update(adminId: string, id: string, input: AdminCompanyDto) {
    return this.change(id, async (tx, company) => {
      const suspendedAt =
        input.suspended === undefined ? undefined : input.suspended ? (company.suspendedAt ?? new Date()) : null;
      await tx.tenant.update({ where: { id }, data: { plan: input.plan, suspendedAt } });
      await audit(tx, id, adminId, 'admin.company', { plan: input.plan, suspended: input.suspended });
    });
  }

  setPack(adminId: string, id: string, input: AdminPackDto) {
    const { pack, enabled, locked } = input;
    return this.change(id, async (tx) => {
      if (pack === 'core' && !enabled) throw new AppError('PACK_LOCKED');
      if (enabled && !BUILT.includes(pack)) throw new AppError('PACK_UNAVAILABLE');
      await tx.companyPack.upsert({
        where: { tenantId_pack: { tenantId: id, pack } },
        create: { tenantId: id, pack, enabled, locked },
        update: { enabled, locked },
      });
      await audit(tx, id, adminId, 'admin.pack', { pack, enabled, locked });
    });
  }

  private change(
    id: string,
    work: (tx: Prisma.TransactionClient, company: { suspendedAt: Date | null }) => Promise<void>,
  ) {
    return withTenant(this.prisma, id, async (tx) => {
      // The lock needs a company that exists; read it again once no one else is writing it.
      if (!(await tx.tenant.findUnique({ where: { id } }))) throw new AppError('NOT_FOUND');
      await lockTenant(tx, id);
      await work(tx, await tx.tenant.findUniqueOrThrow({ where: { id } }));
    });
  }
}
