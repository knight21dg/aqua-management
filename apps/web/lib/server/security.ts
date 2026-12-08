/** Pure checks used by the server routes, kept apart so that they can be tested. */
import { isIP } from 'node:net';

/**
 * The visitor's address, from X-Forwarded-For. `proxies` is how many reverse proxies stand in front of this
 * website: each adds one address at the end, so anything further left was written by the visitor and is
 * not believed. Null when there is no proxy to trust or the header does not hold an address there.
 */
export function visitorAddress(forwardedFor: string | null, proxies: string | undefined): string | null {
  const hops = Number(proxies ?? 0);
  if (!forwardedFor || !Number.isInteger(hops) || hops < 1) return null;
  const address = forwardedFor.split(',').at(-hops)?.trim();
  return address && isIP(address) ? address : null;
}

/** A POST must come from this site's own pages (the Origin header names the same host). */
export function sameOrigin(origin: string | null, host: string | null): boolean {
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/**
 * Runs `work` once per key while it is in progress and for `keepMs` after it succeeds. A refresh token
 * works only once and a second use revokes the session, so requests that arrive together must share one
 * refresh. Assumes one web server instance.
 */
export function singleFlight<T>(keepMs: number) {
  const flights = new Map<string, Promise<T>>();
  return (key: string, work: () => Promise<T>): Promise<T> => {
    const running = flights.get(key);
    if (running) return running;
    const flight = work();
    flights.set(key, flight);
    flight.then(
      () => setTimeout(() => flights.delete(key), keepMs).unref?.(),
      () => flights.delete(key),
    );
    return flight;
  };
}
