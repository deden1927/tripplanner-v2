import { spawn } from 'node:child_process';
export async function qaServer(action: 'start' | 'stop') {
  const env = {
    ...process.env,
    NODE_ENV: 'test',
    V2_MOCK_GEMINI: 'true',
    V2_DATA_DIR: process.env.PLAYWRIGHT_DATA_DIR ?? '.local/e2e',
    LOCAL_FRONTEND_PORT: '5176',
    LOCAL_API_PORT: '3004',
    LOCAL_DATABASE_PORT: '55435',
  };
  await new Promise<void>((resolve, reject) => {
    const child = spawn(process.execPath, ['--import', 'tsx', 'scripts/control.ts', action], {
      env,
      stdio: 'inherit',
      windowsHide: true,
    });
    child.on('exit', (code) =>
      code === 0 ? resolve() : reject(new Error('QA_SERVER_CONTROL_FAILED')),
    );
    child.on('error', reject);
  });
}
