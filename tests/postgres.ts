import { mkdir, mkdtemp } from 'node:fs/promises';
import { createServer } from 'node:net';
import { resolve, sep } from 'node:path';
import { randomBytes } from 'node:crypto';
import EmbeddedPostgres from 'embedded-postgres';

async function freePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('PORT_UNAVAILABLE');
  await new Promise<void>((resolve, reject) =>
    server.close((error) => {
      if (error) reject(error);
      else resolve();
    }),
  );
  return address.port;
}
export async function startTestPostgres() {
  const root = resolve('.local');
  await mkdir(root, { recursive: true });
  const directory = await mkdtemp(resolve(root, 'qa-postgres-'));
  if (!directory.startsWith(root + sep)) throw new Error('QA_DATABASE_PATH_OUTSIDE_WORKSPACE');
  const port = await freePort();
  const password = randomBytes(24).toString('hex');
  const cluster = new EmbeddedPostgres({
    databaseDir: directory,
    user: 'synthetic_qa',
    password,
    port,
    persistent: true,
    createPostgresUser: false,
    authMethod: 'scram-sha-256',
    postgresFlags: ['-h', '127.0.0.1'],
    autoRehydrateSymlinks: true,
    onLog: () => {},
    onError: () => {},
  });
  await cluster.initialise();
  await cluster.start();
  return { cluster, url: `postgresql://synthetic_qa:${password}@127.0.0.1:${port}/postgres` };
}
