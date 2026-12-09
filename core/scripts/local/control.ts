import { mkdir, readFile, open, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { localSettings, availableLanAddresses } from './config.js';
type State = {
  phase: string;
  run_id: string;
  control_port: number;
  control_nonce: string;
  frontend_url: string;
  api_url: string;
  database_host: string;
  database_port: number;
  mode: string;
};
const dir = resolve('.local/m4');
await mkdir(dir, { recursive: true });
const readState = async () =>
  JSON.parse(await readFile(resolve(dir, 'state.json'), 'utf8')) as State;
const call = async (s: State, path: string) => {
  const r = await fetch(`http://127.0.0.1:${s.control_port}${path}`, {
    headers: { 'x-local-control': s.control_nonce },
    signal: AbortSignal.timeout(2000),
  });
  if (!r.ok) throw new Error('LOCAL_CONTROL_UNAVAILABLE');
  return r.json() as Promise<{ run_id: string }>;
};
const action = process.argv[2] ?? 'check';
if (action === 'addresses') {
  console.log(JSON.stringify({ private_ipv4: availableLanAddresses() }));
  process.exit(0);
}
if (action === 'start') {
  const requested = localSettings(process.env);
  let activeState: State | undefined;
  try {
    const s = await readState();
    if (s.phase === 'READY' && (await call(s, '/status')).run_id === s.run_id) {
      activeState = s;
    }
  } catch {
    /* start a fresh tracked session */
  }
  if (activeState) {
    if (
      activeState.mode !== requested.DEV_ACCESS_MODE ||
      activeState.frontend_url !== requested.frontendOrigin
    )
      throw new Error('LOCAL_SESSION_MODE_DIFFERS_STOP_FIRST');
    console.log(`Sudah berjalan: ${activeState.frontend_url}/planner`);
    process.exit(0);
  }
  const runId = randomUUID(),
    log = await open(resolve(dir, 'supervisor.log'), 'a');
  const child = spawn(process.execPath, ['--import', 'tsx', 'scripts/local/supervisor.ts'], {
    cwd: process.cwd(),
    env: { ...process.env, LOCAL_RUN_ID: runId },
    detached: true,
    windowsHide: true,
    stdio: ['ignore', log.fd, log.fd],
  });
  child.unref();
  await log.close();
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    try {
      const s = await readState();
      if (s.run_id === runId && s.phase === 'READY') {
        console.log(
          `TripPlanner: ${s.frontend_url}/planner\nAPI: ${s.api_url}/api/health\nPostgreSQL: ${s.database_host}:${s.database_port} / tripplanner_m4_qa\nToken akses lokal: .local/m4/access-token.txt (jangan bagikan atau taruh di URL).`,
        );
        process.exit(0);
      }
      if (s.run_id === runId && ['FAILED', 'STOPPED'].includes(s.phase))
        throw new Error('LOCAL_START_FAILED_SEE_SUPERVISOR_LOG');
    } catch (error) {
      if (error instanceof Error && error.message === 'LOCAL_START_FAILED_SEE_SUPERVISOR_LOG')
        throw error;
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('LOCAL_START_TIMEOUT_SEE_SUPERVISOR_LOG');
} else {
  const s = await readState();
  if (action === 'stop') {
    if (s.phase === 'STOPPED') {
      console.log('Layanan sesi ini sudah berhenti.');
      process.exit(0);
    }
    await call(s, '/stop');
    const deadline = Date.now() + 15000;
    while (Date.now() < deadline) {
      if ((await readState()).phase === 'STOPPED') {
        console.log('Layanan sesi lokal dihentikan; database dipertahankan.');
        process.exit(0);
      }
      await new Promise((r) => setTimeout(r, 200));
    }
    throw new Error('LOCAL_STOP_TIMEOUT');
  }
  if (action !== 'check') throw new Error('LOCAL_ACTION_INVALID');
  const own = await call(s, '/status');
  if (own.run_id !== s.run_id || s.phase !== 'READY') throw new Error('LOCAL_TRACKING_MISMATCH');
  const api = (await fetch(s.api_url + '/api/ready').then((r) => r.json())) as { database: string };
  const web = await fetch(s.frontend_url + '/api/health');
  if (api.database !== 'connected' || !web.ok) throw new Error('LOCAL_READINESS_FAILED');
  const result = {
    phase: s.phase,
    frontend_url: s.frontend_url + '/planner',
    api_url: s.api_url,
    database_host: s.database_host,
    database_port: s.database_port,
    mode: s.mode,
    database: api.database,
    api_proxy: 'PASS',
    main_study_enabled: false,
  };
  console.log(JSON.stringify(result, null, 2));
  await writeFile(resolve('artifacts', 'm4-local-status.json'), JSON.stringify(result, null, 2));
}
