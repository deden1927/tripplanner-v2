import { spawn } from 'node:child_process';

const api = spawn(process.execPath, ['--import', 'tsx', 'apps/api/src/server.ts'], {
  stdio: 'inherit',
  env: { ...process.env, NODE_ENV: 'development', ENABLE_DEVELOPER_PREVIEW: 'true' },
});
const web = spawn(
  process.execPath,
  ['node_modules/vite/bin/vite.js', '--config', 'apps/web/vite.config.ts'],
  { stdio: 'inherit' },
);
let closing = false;
const close = () => {
  if (closing) return;
  closing = true;
  api.kill();
  web.kill();
};
process.once('SIGINT', close);
process.once('SIGTERM', close);
for (const child of [api, web])
  child.once('exit', (code) => {
    close();
    process.exitCode = code ?? 1;
  });
