import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
const records: { name: string; started_at: string; exit_code: number; status: string }[] = [];
await mkdir('artifacts', { recursive: true });
async function run(name: string, args: string[]) {
  const started = new Date().toISOString();
  const code = await new Promise<number>((r) => {
    const child = spawn(process.execPath, args, {
      stdio: 'inherit',
      windowsHide: true,
      env: process.env,
    });
    child.on('exit', (c) => r(c ?? 1));
    child.on('error', () => r(1));
  });
  records.push({
    name,
    started_at: started,
    exit_code: code,
    status: code === 0 ? 'PASS' : 'FAIL',
  });
}
let integrity = true;
const checkpoint = JSON.parse(
  await readFile('../legacy/tripplanner-v1/checkpoint.json', 'utf8'),
) as { files: { path: string; sha256: string }[] };
for (const file of checkpoint.files) {
  const bytes = await readFile(resolve('../legacy/tripplanner-v1/source', file.path));
  if (createHash('sha256').update(bytes).digest('hex') !== file.sha256) integrity = false;
}
for (const path of [
  'packages/validator/src/index.ts',
  'packages/shared-contracts/src/index.ts',
  'packages/shared-contracts/src/public.ts',
  'config/allocation-n30.v2.json',
  ...['S1', 'S2', 'S3', 'X', 'Y'].map((id) => 'scenarios/drafts/' + id + '.json'),
]) {
  const [legacy, current] = await Promise.all([
    readFile(resolve('../legacy/tripplanner-v1/source', path)),
    readFile(resolve('core', path)),
  ]);
  if (!legacy.equals(current)) integrity = false;
}
records.push({
  name: 'V1 checkpoint and reused validator/scenarios/allocation byte integrity',
  started_at: new Date().toISOString(),
  exit_code: integrity ? 0 : 1,
  status: integrity ? 'PASS' : 'FAIL',
});
await run('TypeScript', ['node_modules/typescript/bin/tsc', '--noEmit']);
await run('Formatting', [
  'node_modules/prettier/bin/prettier.cjs',
  '--check',
  'backend',
  'frontend',
  'shared',
  'database',
  'scripts',
  'tests',
  'vite.config.ts',
  'vitest.config.ts',
  'playwright.config.ts',
]);
await run('Frontend build', ['--import', 'tsx', 'scripts/build.ts']);
await run('PostgreSQL integration — TEST_ONLY_MOCK', ['node_modules/vitest/vitest.mjs', 'run']);
await run('Browser end-to-end — TEST_ONLY_MOCK', ['node_modules/@playwright/test/cli.js', 'test']);
await run('Gemini availability check (separate status)', [
  '--env-file-if-exists=.env',
  '--import',
  'tsx',
  'scripts/check-gemini.ts',
]);
const live = JSON.parse(await readFile('artifacts/gemini-live-check.json', 'utf8'));
const result = {
  at: new Date().toISOString(),
  scope: 'V2_DEVELOPMENT_QA_ONLY',
  real_participant_data: false,
  records,
  software_qa: records.every((r) => r.status === 'PASS') ? 'PASS' : 'FAIL',
  live_gemini: live,
  overall_application: 'NOT_VERIFIED_UNTIL_LIVE_B_AND_C_SMOKE',
  main_study_enabled: false,
};
await writeFile('artifacts/verification.json', JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
if (!records.every((r) => r.status === 'PASS')) process.exitCode = 1;
