import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Scope } from '../../shared/access';
import { logChange } from '../../shared/change-log';
import { PrismaService } from '../../shared/prisma.service';
import { withTenant } from '../../shared/tenancy';

export interface NewFarm {
  name: string;
  species?: string;
  branchId?: string;
  ponds: { name?: string; areaM2: number }[];
}

@Injectable()
export class FarmService {
  constructor(private readonly prisma: PrismaService) {}

  /** Runs inside the caller's tenant transaction. Unnamed ponds become "Pond 1" to "Pond N". */
  async createWithPonds(tx: Prisma.TransactionClient, tenantId: string, farm: NewFarm) {
    const created = await tx.farm.create({
      data: { tenantId, name: farm.name, defaultSpecies: farm.species, branchId: farm.branchId },
    });
    await logChange(tx, tenantId, 'farm', created.id);
    const ponds = await tx.pond.createManyAndReturn({
      data: farm.ponds.map((p, i) => ({
        tenantId,
        farmId: created.id,
        name: p.name ?? `Pond ${i + 1}`,
        areaM2: p.areaM2,
        // Distinct times keep the ponds in the order the user entered them.
        createdAt: new Date(Date.now() + i),
      })),
    });
    for (const pond of ponds) await logChange(tx, tenantId, 'pond', pond.id);
    return created;
  }

  list(tenantId: string, scope: Scope) {
    return withTenant(this.prisma, tenantId, async (tx) => {
      const farms = await tx.farm.findMany({ where: { deletedAt: null }, orderBy: { createdAt: 'asc' } });
      const all = await tx.pond.findMany({ where: { deletedAt: null }, orderBy: { createdAt: 'asc' } });
      const ponds = all.filter((p) => scope.pond(p.id, p.farmId));
      const seen = farms.filter((f) => scope.wholeFarm(f.id) || ponds.some((p) => p.farmId === f.id));
      return {
        farms: seen.map((f) => ({
          id: f.id,
          name: f.name,
          species: f.defaultSpecies,
          ponds: ponds
            .filter((p) => p.farmId === f.id)
            .map((p) => ({ id: p.id, name: p.name, areaM2: p.areaM2.toNumber() })),
        })),
      };
    });
  }
}
