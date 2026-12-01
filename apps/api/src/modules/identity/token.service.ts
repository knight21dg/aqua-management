import { createHash, randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { sign, verify } from 'jsonwebtoken';
import { CONFIG, Config } from '../../shared/config';
import { AppError } from '../../shared/errors';

export interface AccessClaims {
  userId: string;
  sessionId: string;
  tenantId?: string;
  membershipId?: string;
}

const ISSUER = 'aquaflow';
const AUDIENCE = 'aquaflow-api';

@Injectable()
export class TokenService {
  constructor(@Inject(CONFIG) private readonly config: Config) {}

  signAccess(c: AccessClaims): string {
    return sign({ sid: c.sessionId, tid: c.tenantId, mid: c.membershipId }, this.config.jwtSecret, {
      algorithm: 'HS256',
      subject: c.userId,
      issuer: ISSUER,
      audience: AUDIENCE,
      expiresIn: this.config.accessTtlSeconds,
    });
  }

  verifyAccess(token: string): AccessClaims {
    try {
      const p = verify(token, this.config.jwtSecret, { algorithms: ['HS256'], issuer: ISSUER, audience: AUDIENCE });
      if (typeof p === 'string' || !p.sub || typeof p.sid !== 'string' || !p.exp) throw new Error('claims');
      return { userId: p.sub, sessionId: p.sid, tenantId: p.tid, membershipId: p.mid };
    } catch {
      throw new AppError('UNAUTHENTICATED');
    }
  }

  newRefreshToken(): { token: string; hash: string } {
    const token = randomBytes(32).toString('base64url');
    return { token, hash: this.hashRefreshToken(token) };
  }

  /** The token is 256 random bits, so a plain hash is enough. */
  hashRefreshToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
