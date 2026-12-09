import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { resolve, sep } from 'node:path';
import pg from 'pg';

export type DatabaseState = { database_host: string; database_port: number; database_name: string };
function paths(directory: string) {
  const base = resolve(directory),
    allowed = resolve('.local') + sep;
  if (!base.startsWith(allowed)) throw new Error('LOCAL_DATABASE_DIRECTORY_REQUIRED');
  return {
    data: resolve(base, 'postgres'),
    log: resolve(base, 'postgres-service.log'),
    bin: resolve('node_modules/@embedded-postgres/windows-x64/native/bin/pg_ctl.exe'),
  };
}
export async function databaseStatus(state: DatabaseState, directory: string) {
  const p = paths(directory);
  if (
    state.database_host !== '127.0.0.1' ||
    !/^tripplanner_v2_(dev|test)$/.test(state.database_name)
  )
    throw new Error('LOCAL_DATABASE_IDENTITY_INVALID');
  const secrets = JSON.parse(
    await readFile(resolve(directory, 'runtime-secrets.json'), 'utf8'),
  ) as { db_password: string };
  const client = new pg.Client({
    host: '127.0.0.1',
    port: state.database_port,
    database: state.database_name,
    user: 'tripplanner_qa',
    password: secrets.db_password,
    connectionTimeoutMillis: 1500,
    query_timeout: 1500,
  });
  client.on('error', () => {});
  try {
    await client.connect();
    const result = await client.query<{ directory: string; name: string }>(
      "select current_setting('data_directory') as directory,current_database() as name",
    );
    const row = result.rows[0];
    if (
      !row ||
      resolve(row.directory).toLowerCase() !== p.data.toLowerCase() ||
      row.name !== state.database_name
    )
      throw new Error('LOCAL_DATABASE_OWNERSHIP_MISMATCH');
    return { ok: true, code: null };
  } catch (error) {
    const code =
      (error as { code?: string; message?: string }).code ?? 'LOCAL_DATABASE_UNAVAILABLE';
    if ((error as Error).message === 'LOCAL_DATABASE_OWNERSHIP_MISMATCH') throw error;
    return { ok: false, code: /^[A-Z0-9_]+$/.test(code) ? code : 'LOCAL_DATABASE_UNAVAILABLE' };
  } finally {
    await client.end().catch(() => {});
  }
}
async function pgControl(state: DatabaseState, directory: string, action: 'start' | 'stop') {
  const p = paths(directory);
  if (process.platform !== 'win32') throw new Error('WINDOWS_DATABASE_SERVICE_REQUIRED');
  const args =
    action === 'start'
      ? [
          'start',
          '-D',
          p.data,
          '-l',
          p.log,
          '-o',
          `-p ${state.database_port} -h 127.0.0.1`,
          '-w',
          '-t',
          '15',
        ]
      : ['stop', '-D', p.data, '-m', 'fast', '-w', '-t', '15'];
  const status = await new Promise<number>((done) => {
    const child = spawn(p.bin, args, { stdio: 'ignore', windowsHide: true });
    child.once('error', () => done(1));
    child.once('exit', (code) => done(code ?? 1));
  });
  if (status !== 0)
    throw new Error(
      action === 'start' ? 'LOCAL_DATABASE_START_FAILED' : 'LOCAL_DATABASE_STOP_FAILED',
    );
}
export async function ensureDatabase(state: DatabaseState, directory: string) {
  const current = await databaseStatus(state, directory);
  if (current.ok) return;
  if (current.code !== 'ECONNREFUSED') throw new Error('LOCAL_DATABASE_UNAVAILABLE');
  await pgControl(state, directory, 'start');
  if (!(await databaseStatus(state, directory)).ok) throw new Error('LOCAL_DATABASE_UNAVAILABLE');
}
export async function stopDatabase(state: DatabaseState, directory: string) {
  if ((await databaseStatus(state, directory)).ok) await pgControl(state, directory, 'stop');
}
// pg_ctl starts the Windows server independently of the temporary launcher console.
// The same database is retained; no migration, reset, session command or clock change.
export async function persistDatabaseService(state: DatabaseState, directory: string) {
  if (process.platform !== 'win32') return;
  await stopDatabase(state, directory);
  await ensureDatabase(state, directory);
}
