import { Prisma } from '@prisma/client';

export function audit(
  tx: Prisma.TransactionClient,
  tenantId: string,
  userId: string,
  action: string,
  detail: unknown,
) {
  return tx.auditLog.create({ data: { tenantId, userId, action, detail: detail as Prisma.InputJsonValue } });
}
