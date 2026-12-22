// Writes one backup of the whole database and removes backups older than BACKUP_KEEP_DAYS.
//   MIGRATION_DATABASE_URL=... BACKUP_DIR=... node scripts/ops/backup.mjs
// A backup on the same disk as the database does not survive that disk: copy the folder somewhere else.
import { mkdirSync, readdirSync, renameSync, statSync, unlinkSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { databaseOf, ownerUrl, pg } from './db.mjs';

const url = ownerUrl();
const folder = process.env.BACKUP_DIR ?? join(homedir(), 'aquaflow-backups');
const keepDays = Number(process.env.BACKUP_KEEP_DAYS ?? 14);
if (!Number.isInteger(keepDays) || keepDays < 1) throw new Error('BACKUP_KEEP_DAYS must be a whole number above 0');
// The files hold every company's books, so only this user may open them.
mkdirSync(folder, { recursive: true, mode: 0o700 });

const name = databaseOf(url);
const file = join(folder, `${name}-${new Date().toISOString().replace(/[:.]/g, '-')}.dump`);
// Written under another name first, so that a failed run never looks like a good backup.
pg('pg_dump', url, ['-Fc', '-f', `${file}.part`, name]);
renameSync(`${file}.part`, file);
console.log(`Backup written: ${file} (${Math.round(statSync(file).size / 1024)} KB)`);

// Old backups go only after a new one has succeeded.
const limit = Date.now() - keepDays * 86_400_000;
for (const entry of readdirSync(folder)) {
  if (!entry.startsWith(`${name}-`) || !entry.endsWith('.dump')) continue;
  if (statSync(join(folder, entry)).mtimeMs < limit) unlinkSync(join(folder, entry));
}
