// cPanel "Application startup file". Loads .env from this folder, then starts the server.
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
      new Date().toISOString() + ' TRIPPLANNER_START_FAILED\n' +
        ((error && error.stack) || String(error)) + '\n\n',
    );
  } catch {}
  process.exit(1);
});
