import { mkdir, readFile, writeFile, access, open, unlink } from 'node:fs/promises';
import { createServer as netServer } from 'node:net';
import { createServer } from 'node:http';
import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';
import { localSettings } from './config.js';
import { createDatabase } from '../../database/client.js';
import { migrator } from '../../database/migrate.js';
import { seedDrafts } from '../../database/seeds/drafts.js';
import { generateManifest } from '../generate-manifest.js';

const dir = resolve('.local/m4');
await mkdir(dir, { recursive: true });
const runId = process.env.LOCAL_RUN_ID ?? randomBytes(16).toString('hex'),
  statePath = resolve(dir, 'state.json'),
  lockPath = resolve(dir, 'supervisor.lock');
let lock: Awaited<ReturnType<typeof open>>;
try {
  lock = await open(lockPath, 'wx');
  await lock.writeFile(JSON.stringify({ run_id: runId, pid: process.pid }));
} catch {
  console.error('LOCAL_SESSION_ALREADY_TRACKED');
  process.exit(1);
}
const settings = localSettings(process.env),
  children: ChildProcess[] = [];
let cluster: EmbeddedPostgres | undefined,
  closing = false,
  controlPort = 0;
const nonce = randomBytes(32).toString('base64url');
const state = async (phase: string, extra: Record<string, unknown> = {}) =>
  writeFile(
    statePath,
    JSON.stringify(
      {
        run_id: runId,
        pid: process.pid,
        control_port: controlPort,
        control_nonce: nonce,
        phase,
        frontend_url: settings.frontendOrigin,
        api_url: `http://127.0.0.1:${settings.LOCAL_API_PORT}`,
        database_host: '127.0.0.1',
        database_port: settings.LOCAL_DATABASE_PORT,
        database_name: 'tripplanner_m4_qa',
        mode: settings.DEV_ACCESS_MODE,
        children: children.map((c) => c.pid),
        ...extra,
      },
      null,
      2,
    ),
  );
const control = createServer((req, res) => {
  if (req.headers['x-local-control'] !== nonce) {
    res.writeHead(403);
    res.end();
    return;
  }
  res.setHeader('Content-Type', 'application/json');
  if (req.url === '/stop') {
    res.end(JSON.stringify({ stopping: true, run_id: runId }));
    void close();
  } else res.end(JSON.stringify({ run_id: runId, active: !closing }));
});
async function close() {
  if (closing) return;
  closing = true;
  for (const child of children) if (child.exitCode === null) child.kill('SIGTERM');
  await Promise.all(
    children.map((c) =>
      c.exitCode !== null
        ? Promise.resolve()
        : new Promise<void>((r) => {
            c.once('exit', () => r());
            setTimeout(r, 5000).unref();
          }),
    ),
  );
  try {
    await cluster?.stop();
  } catch {
    console.error('LOCAL_DATABASE_STOP_FAILED');
  }
  await state('STOPPED');
  await new Promise<void>((r) => control.close(() => r()));
  await lock.close();
  const tracked = JSON.parse(await readFile(lockPath, 'utf8')) as { run_id: string };
  if (tracked.run_id === runId) await unlink(lockPath);
  process.exit(0);
}
process.once('SIGINT', () => void close());
process.once('SIGTERM', () => void close());
async function portFree(port: number, host: string) {
  const s = netServer();
  await new Promise<void>((r, j) => {
    s.once('error', j);
    s.listen(port, host, () => r());
  });
  await new Promise<void>((r) => s.close(() => r()));
}
async function ready(url: string) {
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    if (children.some((c) => c.exitCode !== null)) throw new Error('LOCAL_CHILD_EXITED');
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(1500) });
      if (response.ok) return;
    } catch {
      /* startup polling */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('LOCAL_STARTUP_TIMEOUT');
}
try {
  if (process.version !== 'v24.22.1') throw new Error('NODE_24_22_1_REQUIRED');
  await Promise.all([
    portFree(settings.LOCAL_FRONTEND_PORT, settings.LOCAL_FRONTEND_HOST),
    portFree(settings.LOCAL_API_PORT, '127.0.0.1'),
    portFree(settings.LOCAL_DATABASE_PORT, '127.0.0.1'),
  ]);
  await new Promise<void>((r) => control.listen(0, '127.0.0.1', () => r()));
  controlPort = (control.address() as { port: number }).port;
  await state('STARTING');
  const secretsPath = resolve(dir, 'runtime-secrets.json');
  let secrets: { db_password: string; qa_access_token: string; proxy_secret: string };
  try {
    secrets = JSON.parse(await readFile(secretsPath, 'utf8')) as typeof secrets;
  } catch {
    secrets = {
      db_password: randomBytes(32).toString('base64url'),
      qa_access_token: randomBytes(32).toString('base64url'),
      proxy_secret: randomBytes(32).toString('base64url'),
    };
    await writeFile(secretsPath, JSON.stringify(secrets), { mode: 0o600 });
  }
  await writeFile(resolve(dir, 'access-token.txt'), secrets.qa_access_token, { mode: 0o600 });
  const dbDir = resolve(dir, 'postgres');
  await mkdir(dbDir, { recursive: true });
  cluster = new EmbeddedPostgres({
    databaseDir: dbDir,
    user: 'tripplanner_qa',
    password: secrets.db_password,
    port: settings.LOCAL_DATABASE_PORT,
    persistent: true,
    createPostgresUser: false,
    authMethod: 'scram-sha-256',
    postgresFlags: ['-h', '127.0.0.1'],
    autoRehydrateSymlinks: true,
    onLog: () => {},
    onError: () => {},
  });
  try {
    await access(resolve(dbDir, 'PG_VERSION'));
  } catch {
    await cluster.initialise();
  }
  await cluster.start();
  const client = cluster.getPgClient('postgres');
  await client.connect();
  try {
    if (
      !(await client.query('select 1 from pg_database where datname=$1', ['tripplanner_m4_qa']))
        .rowCount
    )
      await cluster.createDatabase('tripplanner_m4_qa');
  } finally {
    await client.end();
  }
  const databaseUrl = `postgresql://tripplanner_qa:${secrets.db_password}@127.0.0.1:${settings.LOCAL_DATABASE_PORT}/tripplanner_m4_qa`;
  await generateManifest();
  const db = createDatabase(databaseUrl);
  try {
    const migration = await migrator(db, 'treatments').migrateToLatest();
    if (migration.error) throw new Error('LOCAL_MIGRATION_FAILED');
    await db
      .insertInto('m4_qa_environment')
      .values({ singleton: true, scope: 'LOCAL_SYNTHETIC_QA_ONLY' })
      .onConflict((oc) => oc.column('singleton').doNothing())
      .execute();
    await seedDrafts(db, process.cwd());
  } finally {
    await db.destroy();
  }
  const shared = {
    ...process.env,
    QA_PROXY_SECRET: secrets.proxy_secret,
    QA_FRONTEND_ORIGIN: settings.frontendOrigin,
    LOCAL_FRONTEND_HOST: settings.LOCAL_FRONTEND_HOST,
    LOCAL_FRONTEND_PORT: String(settings.LOCAL_FRONTEND_PORT),
    LOCAL_API_PORT: String(settings.LOCAL_API_PORT),
    ENABLE_LOCAL_LAN: settings.ENABLE_LOCAL_LAN,
    DEV_ACCESS_MODE: settings.DEV_ACCESS_MODE,
  };
  const start = (args: string[], env: NodeJS.ProcessEnv) => {
    const child = spawn(process.execPath, args, {
      cwd: process.cwd(),
      env,
      stdio: 'inherit',
      windowsHide: true,
    });
    children.push(child);
    child.once('exit', () => {
      if (!closing) {
        console.error('LOCAL_CHILD_EXITED');
        void close();
      }
    });
    return child;
  };
  start(['--import', 'tsx', 'apps/api/src/server.ts'], {
    ...shared,
    NODE_ENV: 'test',
    HOST: '127.0.0.1',
    PORT: String(settings.LOCAL_API_PORT),
    DATABASE_URL: databaseUrl,
    ENABLE_DEVELOPER_PREVIEW: 'false',
    ENABLE_EXPERIMENT_RUNTIME: 'false',
    ENABLE_DEV_HARNESS: 'true',
    QA_ACCESS_TOKEN: secrets.qa_access_token,
    MAIN_STUDY_ENABLED: 'false',
    ENABLE_LIVE_LLM: 'false',
    RESEARCH_DATA_MODE: 'synthetic_only',
    LOG_LEVEL: 'warn',
  });
  await ready(`http://127.0.0.1:${settings.LOCAL_API_PORT}/api/ready`);
  start(['node_modules/vite/bin/vite.js', '--config', 'apps/web/vite.config.ts'], {
    ...shared,
    NODE_ENV: 'development',
  });
  await ready(settings.frontendOrigin + '/api/health');
  await state('READY');
  console.log(
    `LOCAL_QA_READY ${settings.frontendOrigin}/planner — synthetic only; backend/database loopback.`,
  );
} catch (error) {
  const code =
    error instanceof Error && /^[A-Z_0-9]+$/.test(error.message)
      ? error.message
      : 'LOCAL_STARTUP_FAILED';
  console.error(code);
  await state('FAILED', { error_code: code });
  await close();
}
