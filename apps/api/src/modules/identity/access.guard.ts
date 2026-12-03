import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { ACCESS_RULE, AccessRule, Auth, accessOf } from '../../shared/access';
import { AppError } from '../../shared/errors';
import { PrismaService } from '../../shared/prisma.service';
import { withTenant } from '../../shared/tenancy';
import { TokenService } from './token.service';

/**
 * Global guard, deny by default. Session and membership are read from the database on every
 * request, so logout and removal take effect at once rather than when the token expires.
 */
@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokenService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const rule = this.reflector.getAllAndOverride<AccessRule | undefined>(ACCESS_RULE, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!rule) throw new AppError('FORBIDDEN');
    if (rule.kind === 'public') return true;

    const request = context.switchToHttp().getRequest<Request & { auth?: Auth }>();
    const [scheme, token] = (request.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new AppError('UNAUTHENTICATED');
    const claims = this.tokens.verifyAccess(token);

    const session = await this.prisma.session.findFirst({
      where: { id: claims.sessionId, userId: claims.userId, revokedAt: null, expiresAt: { gt: new Date() } },
    });
    if (!session) throw new AppError('UNAUTHENTICATED');
    request.auth = { userId: claims.userId, sessionId: claims.sessionId };
    if (rule.kind === 'signed-in') return true;

    const { tenantId, membershipId } = claims;
    if (!tenantId || !membershipId) throw new AppError('TENANT_REQUIRED');
    const access = await withTenant(this.prisma, tenantId, async (tx) => {
      const membership = await tx.membership.findFirst({
        where: { id: membershipId, userId: claims.userId, tenantId, revokedAt: null },
      });
      return membership && accessOf(tx, tenantId, membershipId, membership.roleKey);
    });
    if (!access?.permissions.includes(rule.permission)) throw new AppError('FORBIDDEN');
    request.auth.tenant = { tenantId, membershipId, ...access };
    return true;
  }
}
