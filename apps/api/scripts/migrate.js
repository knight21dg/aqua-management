// Runs Prisma migrations as the schema owner, never as the application role.
const { execSync } = require('node:child_process');

const url =
  process.env.MIGRATION_DATABASE_URL ??
  'postgresql://aqua_owner:local_owner_only@127.0.0.1:5440/aquaflow'; // local development default

execSync('npx prisma migrate deploy', { stdio: 'inherit', env: { ...process.env, DATABASE_URL: url } });
