/** Pure checks used by the server routes, kept apart so that they can be tested. */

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
