import { resolve } from 'node:path';
import { it, expect } from 'vitest';
import { runtimeResources } from '../core/packages/session-runtime/src/resources.js';
import { DraftRuntimePolicy } from '../core/packages/shared-contracts/src/runtime.js';

const root = resolve('core');

it('hashes the runtime sources once per process and policy', async () => {
  const first = await runtimeResources(root, DraftRuntimePolicy);
  const again = await runtimeResources(root, structuredClone(DraftRuntimePolicy));
  expect(again).toBe(first);
  const local = await runtimeResources(root, DraftRuntimePolicy, true);
  expect(local).not.toBe(first);
  expect(local.runtimeManifest.checksum).not.toBe(first.runtimeManifest.checksum);
});
