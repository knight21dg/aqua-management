import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Length, Matches, Max, Min } from 'class-validator';
import { Prisma } from '@prisma/client';
import { logChange } from '../../shared/change-log';
import { APPLIED, OpContext, Outcome, parse, Rejected } from '../../shared/operation';

const NOT_BLANK = /\S/;
const MOBILE = /^\+91[6-9]\d{9}$/;
/** Fifteen characters: state code, PAN, entity number, Z, check character. */
const GSTIN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const LIMIT = 1_000_000_000_000;

export const PARTY_KINDS = ['farmer', 'dealer', 'supplier', 'buyer', 'lab', 'technician', 'other'] as const;

class PartyCreate {
  @IsUUID() id!: string;
  @IsIn(PARTY_KINDS) kind!: string;
  @IsString() @Length(1, 80) @Matches(NOT_BLANK) name!: string;
  @IsOptional() @Matches(MOBILE) mobile?: string;
  @IsOptional() @IsString() @Length(1, 80) @Matches(NOT_BLANK) village?: string;
  @IsOptional() @Matches(GSTIN) gstin?: string;
  /** Positive: the company owes the party. Negative: the party owes the company. */
  @IsOptional() @Type(() => Number) @IsInt() @Min(-LIMIT) @Max(LIMIT) openingBalancePaise?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(LIMIT) creditLimitPaise?: number;
}

/** A field left out stays as it is; null clears it. The kind and the opening balance are fixed once the party exists. */
class PartyUpdate {
  @IsUUID() id!: string;
  @IsOptional() @IsString() @Length(1, 80) @Matches(NOT_BLANK) name?: string;
  @IsOptional() @Matches(MOBILE) mobile?: string | null;
  @IsOptional() @IsString() @Length(1, 80) @Matches(NOT_BLANK) village?: string | null;
  @IsOptional() @Matches(GSTIN) gstin?: string | null;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(LIMIT) creditLimitPaise?: number | null;
}

class PartyRef {
  @IsUUID() id!: string;
}

/** A change of a party. Dealers and suppliers are also logged as dealers, which the older phone and website read. */
export async function logParty(tx: Prisma.TransactionClient, tenantId: string, id: string, kind: string) {
  await logChange(tx, tenantId, 'party', id);
  if (kind === 'dealer' || kind === 'supplier') await logChange(tx, tenantId, 'dealer', id);
}

/**
 * Two parties may share a mobile number (two shops of one owner), so the number is not unique here; the screens warn.
 * An opening balance is money, so it can be set only when the party is added.
 */
export async function partyCreate({ tx, tenantId }: OpContext, payload: unknown): Promise<Outcome> {
  const d = parse(PartyCreate, payload);
  if (await tx.party.findUnique({ where: { id: d.id } })) throw new Rejected('id_conflict');
  await tx.party.create({
    data: {
      id: d.id,
      tenantId,
      kind: d.kind,
      name: d.name.trim(),
      mobile: d.mobile,
      village: d.village?.trim(),
      gstin: d.gstin,
      openingBalancePaise: d.openingBalancePaise ?? 0,
      creditLimitPaise: d.creditLimitPaise,
    },
  });
  await logParty(tx, tenantId, d.id, d.kind);
  return APPLIED;
}

export async function partyUpdate({ tx, tenantId }: OpContext, payload: unknown): Promise<Outcome> {
  const { id, ...changes } = parse(PartyUpdate, payload);
  const party = await tx.party.findUnique({ where: { id } });
  if (!party) throw new Rejected('unknown_party');
  const data = Object.fromEntries(
    Object.entries(changes)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]),
  );
  if (Object.keys(data).length === 0) throw new Rejected('invalid', ['data']);
  await tx.party.update({ where: { id }, data });
  await logParty(tx, tenantId, id, party.kind);
  return APPLIED;
}

async function setHidden({ tx, tenantId }: OpContext, payload: unknown, hidden: boolean): Promise<Outcome> {
  const { id } = parse(PartyRef, payload);
  const party = await tx.party.findUnique({ where: { id } });
  if (!party) throw new Rejected('unknown_party');
  // Repeating the same decision changes nothing and is not logged again.
  if ((party.hiddenAt !== null) === hidden) return APPLIED;
  await tx.party.update({ where: { id }, data: { hiddenAt: hidden ? new Date() : null } });
  await logParty(tx, tenantId, id, party.kind);
  return APPLIED;
}

/** A party with entries is never deleted: hiding takes it out of new entries and keeps its history. */
export const partyHide = (context: OpContext, payload: unknown) => setHidden(context, payload, true);
export const partyShow = (context: OpContext, payload: unknown) => setHidden(context, payload, false);
