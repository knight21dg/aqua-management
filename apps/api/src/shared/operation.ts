import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { isISO8601, ValidateBy, validateSync, ValidationError } from 'class-validator';

/** The answer to one sync operation. */
export interface Outcome {
  status: 'applied' | 'needs_review' | 'rejected';
  reason?: string;
  fields?: string[];
}

export const APPLIED: Outcome = { status: 'applied' };
export const review = (reason: string): Outcome => ({ status: 'needs_review', reason });

/** Thrown to reject an operation; nothing it wrote is kept. */
export class Rejected extends Error {
  constructor(
    readonly reason: string,
    readonly fields: string[] = [],
  ) {
    super(reason);
  }
}

export interface OpContext {
  tx: Prisma.TransactionClient;
  tenantId: string;
  userId: string;
}

export function invalidFields(errors: ValidationError[], prefix = ''): string[] {
  return errors.flatMap((e) =>
    e.children?.length ? invalidFields(e.children, `${prefix}${e.property}.`) : [`${prefix}${e.property}`],
  );
}

/** Validates an operation payload with the same strictness as a request body. */
export function parse<T extends object>(type: new () => T, data: unknown): T {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) throw new Rejected('invalid', ['data']);
  const instance = plainToInstance(type, data);
  const errors = validateSync(instance, { whitelist: true, forbidNonWhitelisted: true, forbidUnknownValues: true });
  if (errors.length) throw new Rejected('invalid', invalidFields(errors));
  return instance;
}

/** A moment with its date written out. ISO 8601 also allows forms (20261221, 2026-W01) that Date cannot read. */
export const IsInstant = () =>
  ValidateBy({
    name: 'isInstant',
    validator: {
      validate: (value) =>
        typeof value === 'string' &&
        /^\d{4}-\d{2}-\d{2}T/.test(value) &&
        isISO8601(value) &&
        !Number.isNaN(Date.parse(value)),
    },
  });

/** Postgres cannot store the NUL character, in text or in JSON. */
export function hasNul(value: unknown): boolean {
  if (typeof value === 'string') return value.includes('\0');
  if (typeof value !== 'object' || value === null) return false;
  return Object.entries(value).some(([key, inner]) => hasNul(key) || hasNul(inner));
}

/** Database codes that say the values themselves cannot be stored: sending them again cannot help. */
const BAD_DATA = new Set(['P2000', 'P2005', 'P2006', 'P2007', 'P2019', 'P2020', 'P2023']);

/**
 * True when the same operation would fail in the same way every time. Anything else, such as a lost
 * connection, a timeout or a missing migration, is left for the phone to send again.
 */
export function alwaysFails(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError) return BAD_DATA.has(error.code);
  return error instanceof Prisma.PrismaClientValidationError || error instanceof TypeError || error instanceof RangeError;
}

/** A calendar date, YYYY-MM-DD, as a UTC midnight Date for a date column. */
export function toDate(value: string): Date {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Rejected('invalid', ['date']);
  }
  // One day of slack for time zones.
  if (date.getTime() > Date.now() + 36 * 3_600_000) throw new Rejected('future_date');
  return date;
}

export const fromDate = (date: Date | null) => date?.toISOString().slice(0, 10) ?? null;
