// Shared by the backup and restore scripts.
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

/** Runs a PostgreSQL program. The password travels in the environment, never on the command line. */
export function pg(program, url, args, { capture = false } = {}) {
  const { hostname, port, username, password } = new URL(url);
  const binary = process.env.PG_BIN ? join(process.env.PG_BIN, program) : program;
  const result = spawnSync(binary, ['-h', hostname, '-p', port || '5432', '-U', decodeURIComponent(username), ...args], {
    env: { ...process.env, PGPASSWORD: decodeURIComponent(password) },
    stdio: ['ignore', capture ? 'pipe' : 'inherit', 'inherit'],
    encoding: 'utf8',
  });
  if (result.error) throw new Error(`Could not run ${program}: ${result.error.message}. Set PG_BIN to PostgreSQL's bin folder.`);
  if (result.status !== 0) throw new Error(`${program} failed`);
  return result.stdout;
}

/** The connection that may read and write every company's rows: the database owner, as a superuser. */
export function ownerUrl() {
  const url = process.env.MIGRATION_DATABASE_URL;
  if (!url) throw new Error('MIGRATION_DATABASE_URL is not set');
  return url;
}

export const databaseOf = (url) => new URL(url).pathname.slice(1);

export function withDatabase(url, name) {
  const next = new URL(url);
  next.pathname = `/${name}`;
  return next.toString();
}
