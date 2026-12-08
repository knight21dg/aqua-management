import { IsUUID } from 'class-validator';
import { logChange } from '../../shared/change-log';
import { APPLIED, OpContext, Outcome, parse, Rejected } from '../../shared/operation';

class Target {
  @IsUUID() id!: string;
}

/** "I have seen this." The first person to say so is kept; saying it again changes nothing. */
export async function alertAck({ tx, tenantId, userId }: OpContext, payload: unknown): Promise<Outcome> {
  const { id } = parse(Target, payload);
  const row = await tx.alert.findUnique({ where: { id } });
  if (!row) throw new Rejected('unknown_alert');
  if (!row.ackedAt) {
    await tx.alert.update({ where: { id }, data: { ackedBy: userId, ackedAt: new Date() } });
    await logChange(tx, tenantId, 'alert', id);
  }
  return APPLIED;
}
