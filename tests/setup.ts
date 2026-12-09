import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { qaServer } from './qa-server.js';
export default async function setup() {
  let prior = false;
  try {
    await readFile(join(process.env.PLAYWRIGHT_DATA_DIR ?? '.local/e2e', 'state.json'), 'utf8');
    prior = true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  if (prior) await qaServer('stop');
  await qaServer('start');
}
