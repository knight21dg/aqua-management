import { Prisma } from '@prisma/client';
import { BUILT, packStates, packsOf } from '../../shared/packs';

/** The packs of the company whose isolation the transaction is under. */
export async function packsFor(tx: Prisma.TransactionClient, company: { id: string; businessTypes: string[] }) {
  const rows = await tx.companyPack.findMany({ where: { tenantId: company.id } });
  return packStates(company.businessTypes, rows);
}

/** The rows a new company gets for its work. A pack still "coming soon" gets none, so that it comes on when built. */
export function initialPacks(tenantId: string, types: readonly string[]) {
  return packsOf(types)
    .filter((pack) => BUILT.includes(pack))
    .map((pack) => ({ tenantId, pack, enabled: true }));
}
