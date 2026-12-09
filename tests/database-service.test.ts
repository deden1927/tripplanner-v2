import { it, expect } from 'vitest';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:net';
import { resolve } from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';
import {
  databaseStatus,
  ensureDatabase,
  stopDatabase,
  persistDatabaseService,
} from '../scripts/database-service.js';
it('detects an unavailable database and restores the same data through the independent Windows service', async () => {
  await mkdir('.local', { recursive: true });
  const directory = await mkdtemp(resolve('.local/connection-recovery-test-'));
  const server = createServer();
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const port = (server.address() as { port: number }).port;
  await new Promise<void>((done) => server.close(() => done()));
  const password = randomBytes(24).toString('hex');
  await writeFile(
    resolve(directory, 'runtime-secrets.json'),
    JSON.stringify({ db_password: password }),
    { mode: 0o600 },
  );
  const cluster = new EmbeddedPostgres({
    databaseDir: resolve(directory, 'postgres'),
    user: 'tripplanner_qa',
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
  await cluster.createDatabase('tripplanner_v2_test');
  const state = {
    database_host: '127.0.0.1',
    database_port: port,
    database_name: 'tripplanner_v2_test',
  };
  const query = async (text: string) => {
    const client = new pg.Client({
      host: '127.0.0.1',
      port,
      user: 'tripplanner_qa',
      password,
      database: state.database_name,
    });
    await client.connect();
    try {
      return await client.query(text);
    } finally {
      await client.end();
    }
  };
  try {
    await query(
      "create table recovery_canary(value text);insert into recovery_canary values ('QA_DATA_MUST_SURVIVE')",
    );
    expect((await databaseStatus(state, directory)).ok).toBe(true);
    await persistDatabaseService(state, directory);
    expect((await query('select value from recovery_canary')).rows[0].value).toBe(
      'QA_DATA_MUST_SURVIVE',
    );
    await stopDatabase(state, directory);
    expect((await databaseStatus(state, directory)).ok).toBe(false);
    await ensureDatabase(state, directory);
    expect((await query('select value from recovery_canary')).rows[0].value).toBe(
      'QA_DATA_MUST_SURVIVE',
    );
    await expect(databaseStatus({ ...state, database_host: '0.0.0.0' }, directory)).rejects.toThrow(
      'LOCAL_DATABASE_IDENTITY_INVALID',
    );
  } finally {
    await stopDatabase(state, directory);
  }
}, 60000);
