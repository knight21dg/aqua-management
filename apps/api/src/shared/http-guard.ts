import type { NextFunction, Request, Response } from 'express';
import { Config } from './config';
import { errorBody } from './errors';

/** Headers for a JSON API: nothing here is a page, so nothing may be framed, sniffed, cached or leak a referrer. */
export function securityHeaders(config: Pick<Config, 'nodeEnv'>) {
  return (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    res.setHeader('Cache-Control', 'no-store');
    if (config.nodeEnv === 'production') res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
    next();
  };
}

const WINDOW_MS = 60_000;
const MAX_TRACKED = 50_000;

/**
 * A fixed one-minute window per client address, kept in memory: one API process only. The count is lost at a restart and
 * not shared between processes, so a second instance needs a shared store. It stops one address from flooding the API;
 * the sign-in code limits in the database still apply on top. Liveness checks are not counted.
 */
export function rateLimit(config: Pick<Config, 'requestsPerMinutePerIp'>, now: () => number = Date.now) {
  const windows = new Map<string, { count: number; resetAt: number }>();
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.path === '/api/v1/health') return next();
    const t = now();
    if (windows.size > MAX_TRACKED) for (const [ip, w] of windows) if (w.resetAt <= t) windows.delete(ip);
    const key = req.ip ?? 'unknown';
    let w = windows.get(key);
    if (!w || w.resetAt <= t) {
      w = { count: 0, resetAt: t + WINDOW_MS };
      windows.set(key, w);
    }
    w.count += 1;
    if (w.count > config.requestsPerMinutePerIp) {
      const { status, body } = errorBody('TOO_MANY_REQUESTS');
      res.setHeader('Retry-After', Math.max(1, Math.ceil((w.resetAt - t) / 1000)));
      return res.status(status).json(body);
    }
    next();
  };
}
