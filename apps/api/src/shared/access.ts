import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Pack } from './packs';

/** What a person may do. Roles are rows in the database that group these. */
export const PERMISSIONS = [
  // Only the owner: no stored role carries it.
  'company.manage',
  'farm.view',
  'farm.manage',
  'crop.manage',
  'entry.create',
  'entry.correct',
  // Lab results, without the right to change what others entered.
  'lab.add',
  // The farm's safe water ranges, without the rest of its set-up.
  'limits.manage',
  'task.manage',
  // Planning pond visits, and seeing everyone's. Whoever is sent sees their own without it.
  'visit.manage',
  'stock.manage',
  'money.view',
  'money.edit',
  'staff.manage',
  'audit.view',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export type ScopeKind = 'company' | 'farm' | 'pond';
export interface ScopeRow {
  kind: ScopeKind;
  targetId: string | null;
}

/** Where a person may work. */
export class Scope {
  readonly company: boolean;
  private readonly farms: Set<string>;
  private readonly ponds: Set<string>;

  constructor(rows: readonly ScopeRow[]) {
    this.company = rows.some((r) => r.kind === 'company');
    const of = (kind: ScopeKind) => new Set(rows.flatMap((r) => (r.kind === kind && r.targetId ? [r.targetId] : [])));
    this.farms = of('farm');
    this.ponds = of('pond');
  }

  /** All of a farm, including its store. A pond scope is not enough. */
  wholeFarm(farmId: string): boolean {
    return this.company || this.farms.has(farmId);
  }

  pond(pondId: string, farmId: string): boolean {
    return this.wholeFarm(farmId) || this.ponds.has(pondId);
  }

  /** Changes whenever the scope does. */
  key(): string {
    return this.company ? 'company' : [...this.farms, ...this.ponds].sort().join(',');
  }
}

export interface Access {
  role: string;
  permissions: readonly Permission[];
  scope: Scope;
}

/** Read for every request, so a change or a removal takes effect at once. */
export async function accessOf(
  tx: Prisma.TransactionClient,
  tenantId: string,
  membershipId: string,
  role: string,
): Promise<Access> {
  const stored = await tx.role.findUnique({ where: { tenantId_key: { tenantId, key: role } } });
  const permissions =
    role === 'owner' ? PERMISSIONS : PERMISSIONS.filter((p) => stored?.permissions.includes(p));
  const rows = await tx.memberScope.findMany({ where: { membershipId } });
  return { role, permissions, scope: new Scope(rows as ScopeRow[]) };
}

export type AccessRule =
  | { kind: 'public' }
  | { kind: 'signed-in' }
  /** Any active member of the company in the token. */
  | { kind: 'member' }
  /** Knight21 staff. */
  | { kind: 'admin' }
  | { kind: 'permission'; permission: Permission };

export const ACCESS_RULE = 'access-rule';

/** Every route needs exactly one of these. A route without one is refused. */
export const Public = () => SetMetadata(ACCESS_RULE, { kind: 'public' } satisfies AccessRule);
export const SignedIn = () => SetMetadata(ACCESS_RULE, { kind: 'signed-in' } satisfies AccessRule);
export const Member = () => SetMetadata(ACCESS_RULE, { kind: 'member' } satisfies AccessRule);
export const PlatformAdminOnly = () => SetMetadata(ACCESS_RULE, { kind: 'admin' } satisfies AccessRule);
export const REQUIRED_PACK = 'required-pack';
/** The route belongs to a pack and is refused while the company has it off. */
export const RequirePack = (pack: Pack) => SetMetadata(REQUIRED_PACK, pack);
export const RequirePermission = (permission: Permission) =>
  SetMetadata(ACCESS_RULE, { kind: 'permission', permission } satisfies AccessRule);

export interface Auth {
  userId: string;
  sessionId: string;
  /** Present on permission routes: verified against the database for this request. */
  tenant?: Access & { tenantId: string; membershipId: string };
}

export const CurrentAuth = createParamDecorator(
  (_: unknown, context: ExecutionContext): Auth => context.switchToHttp().getRequest<{ auth: Auth }>().auth,
);
