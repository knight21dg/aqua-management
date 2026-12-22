import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CONFIG, Config } from '../../shared/config';
import { AppError } from '../../shared/errors';
import { PrismaService } from '../../shared/prisma.service';
import { OTP_SENDER, OtpSender } from './otp.sender';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

@Injectable()
export class OtpService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CONFIG) private readonly config: Config,
    @Inject(OTP_SENDER) private readonly sender: OtpSender,
  ) {}

  async send(mobile: string, ip: string): Promise<void> {
    const code = this.sender.fixedCode ?? randomInt(0, 1_000_000).toString().padStart(6, '0');
    const limits = this.config.otp;

    const challengeId = await this.prisma.$transaction(async (tx) => {
      // Serialises concurrent requests so the limits cannot be raced. Always IP first, then number.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'otp-ip:' + ip}))`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'otp-mobile:' + mobile}))`;

      const now = Date.now();
      const since = new Date(now - HOUR_MS);
      const forMobile = await tx.otpChallenge.findMany({
        where: { mobile, createdAt: { gt: since } },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      });
      const latest = forMobile[0]?.createdAt.getTime();
      // The fixed test code is public, so limits would protect nothing and only get in the way of a demonstration.
      if (
        !this.sender.fixedCode &&
        (forMobile.length >= limits.maxPerMobilePerHour ||
        (latest !== undefined && now - latest < limits.resendCooldownSeconds * 1000) ||
        (await tx.otpChallenge.count({ where: { ip, createdAt: { gt: since } } })) >= limits.maxPerIpPerHour ||
        (await this.guessesUsed(tx, mobile)) ||
        (await tx.otpChallenge.count({ where: { createdAt: { gt: new Date(now - DAY_MS) } } })) >= limits.maxSendsPerDay)
      ) {
        throw new AppError('OTP_TOO_MANY');
      }

      // Only the newest code works.
      await tx.otpChallenge.updateMany({ where: { mobile, consumedAt: null }, data: { consumedAt: new Date(now) } });
      const row = await tx.otpChallenge.create({
        data: {
          mobile,
          ip,
          codeHash: this.hash(mobile, code),
          createdAt: new Date(now),
          expiresAt: new Date(now + limits.ttlSeconds * 1000),
        },
      });
      return row.id;
    });

    try {
      await this.sender.send(mobile, code);
    } catch (error) {
      await this.prisma.otpChallenge.update({ where: { id: challengeId }, data: { consumedAt: new Date() } });
      throw error;
    }
  }

  /** Consumes the code. Each guess is counted before it is compared. */
  async consume(mobile: string, code: string): Promise<void> {
    // Over all codes of the number, so that asking for a new code does not give new guesses without end.
    if (await this.guessesUsed(this.prisma, mobile)) throw new AppError('OTP_TOO_MANY');

    const challenge = await this.prisma.otpChallenge.findFirst({
      where: { mobile, consumedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    if (!challenge) throw new AppError('OTP_INVALID');

    const counted = await this.prisma.otpChallenge.updateMany({
      where: { id: challenge.id, consumedAt: null, attempts: { lt: this.config.otp.maxAttempts } },
      data: { attempts: { increment: 1 } },
    });
    if (counted.count !== 1) throw new AppError('OTP_INVALID');

    if (!timingSafeEqual(Buffer.from(this.hash(mobile, code)), Buffer.from(challenge.codeHash))) {
      throw new AppError('OTP_INVALID');
    }

    const used = await this.prisma.otpChallenge.updateMany({
      where: { id: challenge.id, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    if (used.count !== 1) throw new AppError('OTP_INVALID');
  }

  private async guessesUsed(db: Prisma.TransactionClient, mobile: string): Promise<boolean> {
    if (this.sender.fixedCode) return false;
    const { _sum } = await db.otpChallenge.aggregate({
      where: { mobile, createdAt: { gt: new Date(Date.now() - DAY_MS) } },
      _sum: { attempts: true },
    });
    return (_sum.attempts ?? 0) >= this.config.otp.maxGuessesPerMobilePerDay;
  }

  private hash(mobile: string, code: string): string {
    return createHmac('sha256', this.config.otpPepper).update(`${mobile}:${code}`).digest('hex');
  }
}
