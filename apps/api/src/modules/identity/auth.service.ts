import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CONFIG, Config } from '../../shared/config';
import { AppError } from '../../shared/errors';
import { PrismaService } from '../../shared/prisma.service';
import { withUser } from '../../shared/tenancy';
import { OtpService } from './otp.service';
import { TokenService } from './token.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly otp: OtpService,
    private readonly tokens: TokenService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  /** Signs in, creating the user on first use. The access token returned carries no company yet. */
  async verify(mobile: string, code: string, deviceId: string) {
    await this.otp.consume(mobile, code);
    const user = await this.prisma.user.upsert({ where: { mobile }, create: { mobile }, update: {} });
    const refresh = this.tokens.newRefreshToken();
    const session = await this.prisma.$transaction(async (tx) => {
      const created = await tx.session.create({
        data: { userId: user.id, deviceId, expiresAt: this.sessionExpiry() },
      });
      await tx.refreshToken.create({ data: { tokenHash: refresh.hash, sessionId: created.id } });
      return created;
    });
    return {
      accessToken: this.tokens.signAccess({ userId: user.id, sessionId: session.id }),
      refreshToken: refresh.token,
      ...(await this.profile(user.id)),
    };
  }

  /**
   * Each refresh token works once. Presenting a used one means it was copied, so the whole session is
   * revoked. The exception is a reply lost on a weak network: for a short time, and only while the
   * replacement has never been used, the same token gets a new replacement and the lost one is retired.
   */
  async refresh(refreshToken: string, tenantId?: string) {
    const tokenHash = this.tokens.hashRefreshToken(refreshToken);
    const next = this.tokens.newRefreshToken();

    // Returns null instead of throwing so that a revocation is committed, not rolled back.
    const session = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.refreshToken.updateMany({
        where: { tokenHash, usedAt: null },
        data: { usedAt: new Date() },
      });
      const row = await tx.refreshToken.findUnique({ where: { tokenHash } });
      if (!row) return null;
      if (claimed.count !== 1 && !(await this.retireLostSuccessor(tx, row))) {
        await tx.session.updateMany({ where: { id: row.sessionId, revokedAt: null }, data: { revokedAt: new Date() } });
        return null;
      }
      const live = await tx.session.updateMany({
        where: { id: row.sessionId, revokedAt: null, expiresAt: { gt: new Date() } },
        data: { expiresAt: this.sessionExpiry() },
      });
      if (live.count !== 1) return null;
      await tx.refreshToken.create({ data: { tokenHash: next.hash, sessionId: row.sessionId } });
      await tx.refreshToken.update({ where: { tokenHash }, data: { successorHash: next.hash } });
      return tx.session.findUnique({ where: { id: row.sessionId } });
    });
    if (!session) throw new AppError('UNAUTHENTICATED');

    // A removed member stays signed in, but without the company.
    const membership = tenantId ? await this.membership(session.userId, tenantId) : null;
    return {
      accessToken: this.tokens.signAccess({
        userId: session.userId,
        sessionId: session.id,
        tenantId: membership?.tenantId,
        membershipId: membership?.id,
      }),
      refreshToken: next.token,
      tenantId: membership?.tenantId ?? null,
    };
  }

  /**
   * True when a used token is being sent again soon after, and its replacement was never used: the reply
   * was probably lost. The replacement is marked used, so that sending it later still ends the session.
   */
  private async retireLostSuccessor(
    tx: Prisma.TransactionClient,
    row: { usedAt: Date | null; successorHash: string | null },
  ): Promise<boolean> {
    const age = Date.now() - (row.usedAt?.getTime() ?? 0);
    if (!row.successorHash || age > this.config.refreshGraceSeconds * 1000) return false;
    const retired = await tx.refreshToken.updateMany({
      where: { tokenHash: row.successorHash, usedAt: null },
      data: { usedAt: new Date() },
    });
    return retired.count === 1;
  }

  /** Returns an access token for one of the user's own companies. */
  async switchTenant(userId: string, sessionId: string, tenantId: string) {
    const membership = await this.membership(userId, tenantId);
    if (!membership) throw new AppError('FORBIDDEN');
    return {
      accessToken: this.tokens.signAccess({ userId, sessionId, tenantId, membershipId: membership.id }),
      tenantId,
    };
  }

  async logout(sessionId: string) {
    await this.prisma.session.updateMany({ where: { id: sessionId, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  /** Every phone and browser of this person, this one too. */
  async logoutEverywhere(userId: string) {
    await this.prisma.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  /** Where this person is signed in, the latest used first. Signing in again on one device does not list it twice. */
  async devices(userId: string, currentSessionId: string) {
    const sessions = await this.prisma.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    // A device in use asks for a new token every few minutes.
    const used = await this.prisma.refreshToken.groupBy({
      by: ['sessionId'],
      where: { sessionId: { in: sessions.map((s) => s.id) } },
      _max: { createdAt: true },
    });
    const usedAt = new Map(used.map((u) => [u.sessionId, u._max.createdAt]));
    const devices = new Map<string, { id: string; kind: 'browser' | 'phone'; signedInAt: Date; usedAt: Date; current: boolean }>();
    for (const s of sessions) {
      const last = usedAt.get(s.id) ?? s.createdAt;
      const known = devices.get(s.deviceId);
      if (known) {
        known.current ||= s.id === currentSessionId;
        if (last > known.usedAt) known.usedAt = last;
      } else {
        devices.set(s.deviceId, {
          id: s.id,
          // The website names its own device ids; every other sign-in is the phone app.
          kind: s.deviceId.startsWith('web-') ? 'browser' : 'phone',
          signedInAt: s.createdAt,
          usedAt: last,
          current: s.id === currentSessionId,
        });
      }
    }
    return [...devices.values()].sort((a, b) => Number(b.current) - Number(a.current) || b.usedAt.getTime() - a.usedAt.getTime());
  }

  /** Ends every session of one device of this person. */
  async signOutDevice(userId: string, sessionId: string) {
    const session = await this.prisma.session.findFirst({ where: { id: sessionId, userId } });
    if (!session) throw new AppError('NOT_FOUND');
    await this.prisma.session.updateMany({
      where: { userId, deviceId: session.deviceId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async rename(userId: string, name: string) {
    await this.prisma.user.update({ where: { id: userId }, data: { name: name.trim() } });
  }

  async profile(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { id: true, mobile: true, name: true, language: true },
    });
    const companies = await withUser(this.prisma, userId, async (tx) => {
      const memberships = await tx.membership.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });
      // The invitation policy also lets invited companies be read, so only memberships are listed here.
      const tenants = await tx.tenant.findMany({ where: { id: { in: memberships.map((m) => m.tenantId) } } });
      return memberships.map((m) => ({
        tenantId: m.tenantId,
        name: tenants.find((t) => t.id === m.tenantId)?.name ?? '',
        role: m.roleKey,
      }));
    });
    // Invitations to this number that are still open.
    const invites = await withUser(this.prisma, userId, async (tx) => {
      const open = await tx.invite.findMany({
        where: { mobile: user.mobile, acceptedAt: null, cancelledAt: null, expiresAt: { gt: new Date() } },
        orderBy: { createdAt: 'asc' },
      });
      const tenants = await tx.tenant.findMany({ where: { id: { in: open.map((i) => i.tenantId) } } });
      return open.map((i) => ({ id: i.id, company: tenants.find((t) => t.id === i.tenantId)?.name ?? '', role: i.roleKey }));
    });
    // Knight21 staff see the way to the admin pages; the server checks the list again on each of them.
    const admin = (await this.prisma.platformAdmin.findUnique({ where: { userId } })) !== null;
    return { user, companies, invites, admin };
  }

  private membership(userId: string, tenantId: string) {
    return withUser(this.prisma, userId, (tx) => tx.membership.findFirst({ where: { userId, tenantId } }));
  }

  private sessionExpiry(): Date {
    return new Date(Date.now() + this.config.sessionTtlDays * 86_400_000);
  }
}
