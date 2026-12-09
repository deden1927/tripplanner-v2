import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';

const checks: { name: string; args: string[] }[] = [
  { name: 'typecheck', args: ['node_modules/typescript/bin/tsc', '--noEmit'] },
  {
    name: 'lint',
    args: [
      'node_modules/eslint/bin/eslint.js',
      'apps',
      'packages',
      'database',
      'scripts',
      'tests',
      '*.ts',
    ],
  },
  {
    name: 'format',
    args: [
      'node_modules/prettier/bin/prettier.cjs',
      '--check',
      'apps',
      'packages',
      'database',
      'scripts',
      'tests',
      '*.json',
      '*.ts',
      '*.mjs',
      '.prettierrc.json',
    ],
  },
  { name: 'build', args: ['--import', 'tsx', 'scripts/build.ts'] },
  { name: 'json-schema', args: ['--import', 'tsx', 'scripts/generate-schemas.ts'] },
  { name: 'manifest', args: ['--import', 'tsx', 'scripts/generate-manifest.ts'] },
  { name: 'scenario-consistency', args: ['--import', 'tsx', 'scripts/check-scenarios.ts'] },
  { name: 'unit-and-integration', args: ['node_modules/vitest/vitest.mjs', 'run'] },
  { name: 'browser-smoke', args: ['node_modules/playwright/cli.js', 'test'] },
  {
    name: 'local-m4-e2e',
    args: ['node_modules/playwright/cli.js', 'test', '--config', 'playwright.m4.config.ts'],
  },
];
await mkdir('artifacts', { recursive: true });
const records = [];
for (const check of checks) {
  const startedAt = new Date().toISOString();
  const exitCode = await new Promise<number>((resolve) => {
    const child = spawn(process.execPath, check.args, { stdio: 'inherit', env: process.env });
    child.once('error', () => resolve(1));
    child.once('exit', (code) => resolve(code ?? 1));
  });
  records.push({
    name: check.name,
    command: `node ${check.args.join(' ')}`,
    started_at_utc: startedAt,
    exit_code: exitCode,
    status: exitCode === 0 ? 'PASS' : 'FAIL',
  });
  await writeFile(
    'artifacts/verification.json',
    JSON.stringify(
      { scope: 'M1_M4_LOCAL_SYNTHETIC_SOFTWARE_QA_ONLY', real_participant_data: false, records },
      null,
      2,
    ),
  );
  if (exitCode !== 0) {
    process.exitCode = exitCode;
    break;
  }
}
