/** The changes the website sends. The same operations as the phone's, applied once per `opId`. */

export interface Op {
  opId: string;
  type: string;
  data: Record<string, unknown>;
}

/** What the website offers. Anything else is refused before it reaches the API. */
export const OP_TYPES = [
  'farm.create', 'pond.create', 'crop.start', 'crop.stock', 'crop.close', 'crop.reopen',
  'record.create', 'record.accept', 'record.void', 'record.verify', 'record.reject',
  'money.create', 'money.price', 'money.accept', 'money.void', 'money.buyer', 'money.split', 'money.unsplit', 'product.create', 'dealer.create',
  'party.create', 'party.update', 'party.hide', 'party.show',
  'alert.ack', 'farm.update', 'pond.update', 'product.update', 'crop.recost',
  'settings.save', 'plan.save', 'plan.remove',
  'visit.plan', 'visit.done', 'visit.extend', 'visit.close',
] as const;
export type OpType = (typeof OP_TYPES)[number];

export const newId = () => crypto.randomUUID();

export const op = (type: OpType, data: Record<string, unknown>): Op => ({ opId: newId(), type, data });

/** A new daily, stock or money fact, dated by the farm's day and stamped now. */
export const fact = (localDate: string, extra: Record<string, unknown>) => ({
  id: newId(),
  localDate,
  occurredAt: new Date().toISOString(),
  ...extra,
});

/**
 * A typed amount as a whole number of the smallest unit: "12.5" at scale 1000 is 12500. Null when it is
 * not a number, is negative or has more places than the unit holds.
 */
export function parseScaled(text: string, scale: number): number | null {
  const clean = text.replace(/[,\s]/g, '');
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(clean)) return null;
  const value = Number(clean) * scale;
  return Math.abs(value - Math.round(value)) < 1e-6 && Number.isSafeInteger(Math.round(value)) ? Math.round(value) : null;
}

/** Empty text is left out. */
export const optional = (text: string | undefined) => (text?.trim() ? text.trim() : undefined);
