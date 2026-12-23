import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Auth, PERMISSIONS, ScopeRow } from '../../shared/access';
import { audit } from '../../shared/audit';
import { lockTenant } from '../../shared/change-log';
import { AppError } from '../../shared/errors';
import { PrismaService } from '../../shared/prisma.service';
import { withTenant, withUser } from '../../shared/tenancy';
import type { InviteDto, MemberDto } from './members.dto';

const INVITE_DAYS = 7;

type Tx = Prisma.TransactionClient;
type Tenant = NonNullable<Auth['tenant']>;

@Injectable()
export class MembersService {
  constructor(private readonly prisma: PrismaService) {}

  roles(me: Tenant) {
    return withTenant(this.prisma, me.tenantId, async (tx) => {
      const roles = await tx.role.findMany({ orderBy: { key: 'asc' } });
      return {
        roles: roles.map((r) => ({
          key: r.key,
          name: r.name,
          permissions: r.key === 'owner' ? PERMISSIONS : r.permissions,
        })),
      };
    });
  }

  list(me: Tenant) {
    return withTenant(this.prisma, me.tenantId, async (tx) => {
      const members = await tx.membership.findMany({ where: { revokedAt: null }, orderBy: { createdAt: 'asc' } });
      const users = await tx.user.findMany({ where: { id: { in: members.map((m) => m.userId) } } });
      const scopes = await tx.memberScope.findMany();
      const invites = await tx.invite.findMany({
        where: { acceptedAt: null, cancelledAt: null, expiresAt: { gt: new Date() } },
        orderBy: { createdAt: 'asc' },
      });
      return {
        members: members.map((m) => {
          const user = users.find((u) => u.id === m.userId);
          return {
            id: m.id,
            mobile: user?.mobile ?? '',
            name: user?.name ?? null,
            role: m.roleKey,
            you: m.id === me.membershipId,
            scopes: scopes.filter((s) => s.membershipId === m.id).map((s) => ({ kind: s.kind, targetId: s.targetId })),
          };
        }),
        invites: invites.map((i) => ({
          id: i.id,
          mobile: i.mobile,
          role: i.roleKey,
          scopes: i.scopes,
          expiresAt: i.expiresAt.toISOString(),
        })),
      };
    });
  }

  invite(me: Tenant, userId: string, input: InviteDto) {
    return this.change(me, async (tx) => {
      const scopes = await this.check(tx, me, input.role, input.scopes);
      // A newer invitation to the same number replaces the old one.
      await tx.invite.updateMany({
        where: { mobile: input.mobile, acceptedAt: null, cancelledAt: null },
        data: { cancelledAt: new Date() },
      });
      const invite = await tx.invite.create({
        data: {
          tenantId: me.tenantId,
          mobile: input.mobile,
          roleKey: input.role,
          scopes: scopes as unknown as Prisma.InputJsonValue,
          invitedBy: userId,
          expiresAt: new Date(Date.now() + INVITE_DAYS * 86_400_000),
        },
      });
      await audit(tx, me.tenantId, userId, 'member.invite', { mobile: input.mobile, role: input.role, scopes });
      return { id: invite.id, expiresAt: invite.expiresAt.toISOString() };
    });
  }

  cancelInvite(me: Tenant, userId: string, id: string) {
    return this.change(me, async (tx) => {
      const done = await tx.invite.updateMany({
        where: { id, acceptedAt: null, cancelledAt: null },
        data: { cancelledAt: new Date() },
      });
      if (done.count !== 1) throw new AppError('NOT_FOUND');
      await audit(tx, me.tenantId, userId, 'member.invite.cancel', { id });
    });
  }

  update(me: Tenant, userId: string, id: string, input: MemberDto) {
    return this.change(me, async (tx) => {
      await this.mayManage(tx, me, id);
      const scopes = await this.check(tx, me, input.role, input.scopes);
      await tx.membership.update({ where: { id }, data: { roleKey: input.role } });
      await this.replaceScopes(tx, me.tenantId, id, scopes);
      await this.keepAnOwner(tx);
      await audit(tx, me.tenantId, userId, 'member.change', { id, role: input.role, scopes });
    });
  }

  remove(me: Tenant, userId: string, id: string) {
    return this.change(me, async (tx) => {
      const member = await this.mayManage(tx, me, id);
      await tx.membership.update({ where: { id }, data: { revokedAt: new Date() } });
      // An invitation still open to their number would let them straight back in.
      const user = await tx.user.findUniqueOrThrow({ where: { id: member.userId } });
      await tx.invite.updateMany({
        where: { mobile: user.mobile, acceptedAt: null, cancelledAt: null },
        data: { cancelledAt: new Date() },
      });
      await this.keepAnOwner(tx);
      await audit(tx, me.tenantId, userId, 'member.remove', { id });
    });
  }

  /** The signed-in person joins the company that invited their number. */
  async accept(userId: string, inviteId: string) {
    // Visible only if it is open and addressed to this person's number.
    const found = await withUser(this.prisma, userId, (tx) => tx.invite.findFirst({ where: { id: inviteId } }));
    if (!found) throw new AppError('NOT_FOUND');
    const tenantId = found.tenantId;
    await withTenant(this.prisma, tenantId, async (tx) => {
      await lockTenant(tx, tenantId);
      const claimed = await tx.invite.updateMany({
        where: { id: inviteId, acceptedAt: null, cancelledAt: null, expiresAt: { gt: new Date() } },
        data: { acceptedAt: new Date() },
      });
      if (claimed.count !== 1) throw new AppError('NOT_FOUND');
      const member = await tx.membership.upsert({
        where: { tenantId_userId: { tenantId, userId } },
        create: { tenantId, userId, roleKey: found.roleKey },
        update: { roleKey: found.roleKey, revokedAt: null },
      });
      await this.replaceScopes(tx, tenantId, member.id, found.scopes as unknown as ScopeRow[]);
      await this.keepAnOwner(tx);
      await audit(tx, tenantId, userId, 'member.join', { id: member.id, role: found.roleKey });
    });
    return { tenantId };
  }

  auditLog(me: Tenant) {
    return withTenant(this.prisma, me.tenantId, async (tx) => {
      const rows = await tx.auditLog.findMany({ orderBy: { id: 'desc' }, take: 200 });
      const users = await tx.user.findMany({ where: { id: { in: rows.map((r) => r.userId) } } });
      return {
        entries: rows.map((r) => ({
          at: r.at.toISOString(),
          by: users.find((u) => u.id === r.userId)?.mobile ?? '',
          name: users.find((u) => u.id === r.userId)?.name ?? null,
          action: r.action,
          detail: r.detail,
        })),
      };
    });
  }

  /** Membership changes of one company run one at a time, so the last owner cannot be removed twice over. */
  private change<T>(me: Tenant, work: (tx: Tx) => Promise<T>) {
    return withTenant(this.prisma, me.tenantId, async (tx) => {
      await lockTenant(tx, me.tenantId);
      return work(tx);
    });
  }

  private async member(tx: Tx, id: string) {
    const member = await tx.membership.findFirst({ where: { id, revokedAt: null } });
    if (!member) throw new AppError('NOT_FOUND');
    return member;
  }

  /** Only someone who could have given a member their role and places may change or remove them. */
  private async mayManage(tx: Tx, me: Tenant, id: string) {
    const member = await this.member(tx, id);
    const scopes = await tx.memberScope.findMany({ where: { membershipId: id } });
    await this.check(
      tx,
      me,
      member.roleKey,
      scopes.map((s) => ({ kind: s.kind, targetId: s.targetId ?? undefined })),
    );
    return member;
  }

  /** Nobody gives more than they have, and every place named must exist. */
  private async check(tx: Tx, me: Tenant, roleKey: string, wanted: { kind: string; targetId?: string }[]) {
    const role = await tx.role.findUnique({ where: { tenantId_key: { tenantId: me.tenantId, key: roleKey } } });
    if (!role) throw new AppError('VALIDATION_FAILED', ['role']);
    const given: readonly string[] = roleKey === 'owner' ? PERMISSIONS : role.permissions;
    const mine: readonly string[] = me.permissions;
    if (roleKey === 'owner' ? me.role !== 'owner' : !given.every((p) => mine.includes(p))) {
      throw new AppError('FORBIDDEN');
    }
    const scopes: ScopeRow[] = [];
    for (const s of wanted) {
      if (s.kind === 'company') {
        if (s.targetId) throw new AppError('VALIDATION_FAILED', ['scopes']);
        scopes.push({ kind: 'company', targetId: null });
        continue;
      }
      const where = { id: s.targetId ?? '', deletedAt: null };
      const farm = s.kind === 'farm' && s.targetId ? await tx.farm.findFirst({ where }) : null;
      const pond = s.kind === 'pond' && s.targetId ? await tx.pond.findFirst({ where }) : null;
      if (!farm && !pond) throw new AppError('VALIDATION_FAILED', ['scopes']);
      const inside = farm ? me.scope.wholeFarm(farm.id) : me.scope.pond(pond!.id, pond!.farmId);
      if (!inside) throw new AppError('FORBIDDEN');
      scopes.push({ kind: farm ? 'farm' : 'pond', targetId: s.targetId! });
    }
    if (scopes.some((s) => s.kind === 'company') && !me.scope.company) throw new AppError('FORBIDDEN');
    // An owner is an owner of everything.
    if (roleKey === 'owner' && !scopes.some((s) => s.kind === 'company')) {
      throw new AppError('VALIDATION_FAILED', ['scopes']);
    }
    return scopes;
  }

  private async replaceScopes(tx: Tx, tenantId: string, membershipId: string, scopes: ScopeRow[]) {
    await tx.memberScope.deleteMany({ where: { membershipId } });
    await tx.memberScope.createMany({
      data: scopes.map((s) => ({ tenantId, membershipId, kind: s.kind, targetId: s.targetId })),
    });
  }

  private async keepAnOwner(tx: Tx) {
    if (!(await tx.membership.count({ where: { roleKey: 'owner', revokedAt: null } }))) {
      throw new AppError('CONFLICT');
    }
  }
}
