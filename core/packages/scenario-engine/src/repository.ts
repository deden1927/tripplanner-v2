import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { loadScenario, type LoadOptions } from './index.js';
import { ScenarioIdSchema } from '../../shared-contracts/src/public.js';

export async function readDraftScenario(root: string, id: unknown, options: LoadOptions) {
  const safeId = ScenarioIdSchema.parse(id);
  const path = resolve(root, 'scenarios', 'drafts', `${safeId}.json`);
  return loadScenario(await readFile(path, 'utf8'), options);
}
