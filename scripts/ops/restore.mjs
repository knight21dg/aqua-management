// Restores a backup into a NEW database. It never writes over an existing one.
//   MIGRATION_DATABASE_URL=... node scripts/ops/restore.mjs <file.dump> <new database name>
// The application role (infra/postgres/init.sql) must already exist on the server.
import { existsSync } from 'node:fs';
import { ownerUrl, pg, withDatabase } from './db.mjs';

const [file, name] = process.argv.slice(2);
if (!file || !name) throw new Error('Usage: node scripts/ops/restore.mjs <file.dump> <new database name>');
if (!existsSync(file)) throw new Error(`No such file: ${file}`);
if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error('Use lower-case letters, digits and _ in the database name');

const admin = withDatabase(ownerUrl(), 'postgres');
// createdb fails if the database is already there, which is the protection wanted.
pg('createdb', admin, [name]);
pg('pg_restore', admin, ['--exit-on-error', '--single-transaction', '-d', name, file]);

const counts = ['tenants', 'users', 'ponds', 'records', 'audit_log'];
console.log(`Restored into ${name}.`);
console.log(
  pg('psql', admin, ['-d', name, '-At', '-c', counts.map((t) => `SELECT '${t}: ' || count(*) FROM ${t}`).join(' UNION ALL ')], {
    capture: true,
  }).trim(),
);
console.log('Check it, then point DATABASE_URL at it.');
