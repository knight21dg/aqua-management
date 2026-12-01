import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';

/** Starter catalogue; grows with the modules. Only the owner role exists so far. */
export type Permission = 'farm.manage' | 'crop.manage' | 'entry.create' | 'money.view' | 'money.edit' | 'stock.manage';

export const ROLE_PERMISSIONS: Readonly<Record<string, readonly Permission[]>> = {
  owner: ['farm.manage', 'crop.manage', 'entry.create', 'money.view', 'money.edit', 'stock.manage'],
};

export type AccessRule =
  | { kind: 'public' }
  | { kind: 'signed-in' }
  | { kind: 'permission'; permission: Permission };

export const ACCESS_RULE = 'access-rule';

/** Every route needs exactly one of these. A route without one is refused. */
export const Public = () => SetMetadata(ACCESS_RULE, { kind: 'public' } satisfies AccessRule);
export const SignedIn = () => SetMetadata(ACCESS_RULE, { kind: 'signed-in' } satisfies AccessRule);
export const RequirePermission = (permission: Permission) =>
  SetMetadata(ACCESS_RULE, { kind: 'permission', permission } satisfies AccessRule);

export interface Auth {
  userId: string;
  sessionId: string;
  /** Present on permission routes: verified against the database for this request. */
  tenant?: { tenantId: string; membershipId: string; role: string };
}

export const CurrentAuth = createParamDecorator(
  (_: unknown, context: ExecutionContext): Auth => context.switchToHttp().getRequest<{ auth: Auth }>().auth,
);
