import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppError } from '../../shared/errors';
import { PrismaService } from '../../shared/prisma.service';
import { withTenant, withUser } from '../../shared/tenancy';
import { FarmService } from '../farm/farm.service';
import { AuthService } from '../identity/auth.service';
import { initialPacks } from '../company/company.packs';
import { SignupDto, startsWithFarm } from './signup.dto';

@Injectable()
export class SignupService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly farms: FarmService,
    private readonly auth: AuthService,
  ) {}

  /**
   * Creates the company, its owner, packs and main branch, and a farm with ponds for a farming business, in
   * one transaction.
   * Repeating the same signupKey returns the company made the first time; the new body is ignored.
   */
  async createCompany(userId: string, sessionId: string, signupKey: string, input: SignupDto) {
    const tenantId = randomUUID();
    try {
      await withTenant(this.prisma, tenantId, async (tx) => {
        const businessTypes = input.businessTypes ?? ['shrimp_farm'];
        await tx.tenant.create({
          data: { id: tenantId, name: input.companyName.trim(), createdBy: userId, signupKey, businessTypes },
        });
        await tx.$executeRaw`SELECT seed_roles(${tenantId}::uuid)`;
        const owner = await tx.membership.create({ data: { tenantId, userId, roleKey: 'owner' } });
        await tx.memberScope.create({ data: { tenantId, membershipId: owner.id, kind: 'company' } });
        await tx.companyPack.createMany({ data: initialPacks(tenantId, businessTypes) });
        const branch = await tx.branch.create({ data: { tenantId, name: 'Main' } });
        if (startsWithFarm(businessTypes)) {
          await this.farms.createWithPonds(tx, tenantId, {
            name: input.farmName!.trim(),
            species: input.species,
            ponds: input.ponds!,
            branchId: branch.id,
          });
        }
        if (input.language) await tx.user.update({ where: { id: userId }, data: { language: input.language } });
      });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')) throw error;
      const existing = await withUser(this.prisma, userId, (tx) =>
        tx.tenant.findFirst({ where: { createdBy: userId, signupKey } }),
      );
      if (!existing) throw new AppError('CONFLICT');
      return { created: false, ...(await this.auth.switchTenant(userId, sessionId, existing.id)) };
    }
    return { created: true, ...(await this.auth.switchTenant(userId, sessionId, tenantId)) };
  }
}
