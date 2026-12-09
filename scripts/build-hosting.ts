// Builds a self-contained folder for cPanel "Setup Node.js App" (Passenger):
// bundled backend (no npm install needed on the server), built frontend, and the
// runtime files from core/ that the session runtime reads and hashes.
import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { build as esbuild } from 'esbuild';
import { build as viteBuild } from 'vite';
import { RuntimeSourceFiles } from '../core/packages/session-runtime/src/resources.js';

const out = resolve('deploy/tripplanner-hosting');
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

await viteBuild({
  configFile: 'vite.config.ts',
  logLevel: 'warn',
  build: { outDir: resolve(out, 'web'), emptyOutDir: true },
});

await esbuild({
  entryPoints: ['backend/server.ts'],
  outfile: resolve(out, 'server.mjs'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  external: ['pg-native'],
  banner: {
    js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);",
  },
  logLevel: 'warning',
});

await cp('core', resolve(out, 'core'), {
  recursive: true,
  filter: (src) => !/[\\/](node_modules|\.local|test-results)([\\/]|$)/.test(src),
});
// The session runtime hashes these sources into each cohort's runtime manifest (audit
// provenance), so they must exist on the server at the same relative paths.
for (const path of RuntimeSourceFiles) {
  const target = resolve(out, 'core', path);
  await mkdir(dirname(target), { recursive: true });
  await cp(resolve('core', path), target);
}

await writeFile(
  resolve(out, 'app.cjs'),
  `// cPanel "Application startup file". Loads .env from this folder, then starts the server.
const { existsSync } = require('node:fs');
process.chdir(__dirname);
if (existsSync('.env')) process.loadEnvFile('.env');
process.env.HOSTING_MODE = 'true';
// Passenger sets NODE_ENV=production, which the research runtime refuses (main study is
// disabled). Run the same draft/QA runtime as the local launcher does.
process.env.NODE_ENV = 'development';
process.env.V2_DATA_DIR = process.env.V2_DATA_DIR || 'private-data';
import('./server.mjs').catch((error) => {
  console.error('TRIPPLANNER_START_FAILED', error);
  // Passenger only shows "Service Unavailable"; keep the reason where File Manager can see it.
  try {
    require('node:fs').appendFileSync(
      'startup-error.log',
      new Date().toISOString() + ' TRIPPLANNER_START_FAILED\\n' +
        ((error && error.stack) || String(error)) + '\\n\\n',
    );
  } catch {}
  process.exit(1);
});
`,
);

await writeFile(
  resolve(out, 'package.json'),
  JSON.stringify(
    {
      name: 'tripplanner-v2-hosting',
      version: '2.0.0-dev',
      private: true,
      main: 'app.cjs',
      engines: { node: '24.x' },
      dependencies: {},
    },
    null,
    2,
  ) + '\n',
);

await writeFile(
  resolve(out, '.env.example'),
  `# Salin jadi .env di folder aplikasi (bukan di public_html), lalu isi.
PUBLIC_ORIGIN=https://trip.domainmu.com
# Database & user dari cPanel > PostgreSQL Databases (nama lengkap dengan awalan user cPanel).
# Bungkus password dengan tanda kutip tunggal; tanpa kutip, tanda # dianggap komentar.
DB_USER=cpaneluser_tripuser
DB_PASSWORD='PASSWORD'
DB_NAME=cpaneluser_tripplanner
DB_HOST=localhost
DB_PORT=5432
# Minimal 32 karakter acak. Jangan diganti setelah ada peserta.
HOSTING_SECRET=
# Tepat 32 byte acak dalam Base64. Simpan cadangannya; tanpa ini kunci JE Router tersimpan tidak bisa dibuka.
JEROUTER_ENCRYPTION_KEY=
# Opsional, hanya jika memakai Gemini.
GEMINI_API_KEY=
GEMINI_MODEL=gemini-4-hydrogen
`,
);

await cp('scripts/hosting-README.md', resolve(out, 'README-HOSTING.md'));
// Server-side files that must survive `git pull` on cPanel and never be committed.
await writeFile(
  resolve(out, '.gitignore'),
  ['.env', 'private-data/', 'config/runtime-public.json', '*.log', 'node_modules/', 'tmp/', ''].join(
    '\n',
  ),
);

console.log('HOSTING_BUILD_READY ' + out);
