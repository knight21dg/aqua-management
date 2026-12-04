import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { ACCESS_RULE, AccessRule, Auth, REQUIRED_PACK, accessOf } from '../../shared/access';
import { AppError } from '../../shared/errors';
import { Pack } from '../../shared/packs';
import { PrismaService } from '../../shared/prisma.service';
import { withTenant } from '../../shared/tenancy';
import { packsFor } from '../company/company.packs';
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
    if (rule.kind === 'admin') {
      const admin = await this.prisma.platformAdmin.findUnique({ where: { userId: claims.userId } });
      if (!admin) throw new AppError('FORBIDDEN');
      return true;
    }

    const { tenantId, membershipId } = claims;
    if (!tenantId || !membershipId) throw new AppError('TENANT_REQUIRED');
    const pack = this.reflector.getAllAndOverride<Pack | undefined>(REQUIRED_PACK, [
      context.getHandler(),
      context.getClass(),
    ]);
    const found = await withTenant(this.prisma, tenantId, async (tx) => {
      const membership = await tx.membership.findFirst({
        where: { id: membershipId, userId: claims.userId, tenantId, revokedAt: null },
      });
      if (!membership) return null;
      const company = await tx.tenant.findUniqueOrThrow({ where: { id: tenantId } });
      const packOn = !pack || (await packsFor(tx, company)).some((p) => p.pack === pack && p.on);
      return {
        access: await accessOf(tx, tenantId, membershipId, membership.roleKey),
        suspended: company.suspendedAt !== null,
        packOn,
      };
    });
    if (!found) throw new AppError('FORBIDDEN');
    if (found.suspended) throw new AppError('COMPANY_SUSPENDED');
    const { access } = found;
    if (rule.kind === 'permission' && !access.permissions.includes(rule.permission)) throw new AppError('FORBIDDEN');
    if (!found.packOn) throw new AppError('PACK_OFF');
    request.auth.tenant = { tenantId, membershipId, ...access };
    return true;
  }
}
