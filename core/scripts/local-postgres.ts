import { mkdir, access } from 'node:fs/promises';
import { resolve } from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';

if (process.env.NODE_ENV === 'production') throw new Error('LOCAL_DATABASE_FOR_DEVELOPMENT_ONLY');
const directory = resolve('.local/postgres');
await mkdir(directory, { recursive: true });
const cluster = new EmbeddedPostgres({
  databaseDir: directory,
  user: 'tripplanner',
  password: 'local-development-only',
  port: 55432,
  persistent: true,
  createPostgresUser: false,
  authMethod: 'scram-sha-256',
  postgresFlags: ['-h', '127.0.0.1'],
  autoRehydrateSymlinks: true,
  onLog: () => {},
  onError: () => {},
});
try {
  await access(resolve(directory, 'PG_VERSION'));
} catch {
  await cluster.initialise();
}
await cluster.start();
const client = cluster.getPgClient('postgres');
try {
  await client.connect();
  const existing = await client.query('select 1 from pg_database where datname = $1', [
    'tripplanner_dev',
  ]);
  if (!existing.rowCount) await cluster.createDatabase('tripplanner_dev');
} finally {
  await client.end();
}
console.log('Local PostgreSQL ready on 127.0.0.1:55432. Development only; Ctrl+C to stop.');
const stop = async () => {
  await cluster.stop();
  process.exit(0);
};
process.once('SIGINT', () => {
  void stop();
});
process.once('SIGTERM', () => {
  void stop();
});
await new Promise<void>(() => {});
