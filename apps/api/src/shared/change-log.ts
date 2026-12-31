import { Prisma } from '@prisma/client';

export type Entity = 'farm' | 'pond' | 'crop' | 'record' | 'money' | 'product' | 'dealer' | 'party' | 'settings' | 'plan' | 'alert' | 'visit';

/**
 * Takes the tenant's write lock until the transaction ends. Writes of one tenant therefore run
 * one at a time, so checks such as "is there already an active crop" cannot race.
 */
export async function lockTenant(tx: Prisma.TransactionClient, tenantId: string): Promise<void> {
  await tx.$executeRaw`
    INSERT INTO tenant_counters (tenant_id, seq) VALUES (${tenantId}::uuid, 0)
    ON CONFLICT (tenant_id) DO UPDATE SET seq = tenant_counters.seq`;
}

/** Every change a phone must learn about goes through here, in the same transaction. */
export async function logChange(
  tx: Prisma.TransactionClient,
  tenantId: string,
  entity: Entity,
  entityId: string,
): Promise<void> {
  await tx.$executeRaw`
    WITH next AS (
      INSERT INTO tenant_counters (tenant_id, seq) VALUES (${tenantId}::uuid, 1)
      ON CONFLICT (tenant_id) DO UPDATE SET seq = tenant_counters.seq + 1
      RETURNING seq
    )
    INSERT INTO change_log (tenant_id, seq, entity, entity_id)
    SELECT ${tenantId}::uuid, seq, ${entity}, ${entityId}::uuid FROM next`;
}
