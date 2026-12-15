import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { checksum, FoundationError } from '../../domain/src/index.js';
import { verifyAllocation } from './allocation.js';
import { RuntimePolicySchema, type RuntimePolicy } from '../../shared-contracts/src/runtime.js';
import { LocalPolicyConfig } from '../../shared-contracts/src/treatments.js';

export const RuntimeSourceFiles = [
  'packages/session-runtime/src/runtime.ts',
  'packages/session-runtime/src/resources.ts',
  'packages/session-runtime/src/allocation.ts',
  'packages/session-runtime/src/audit.ts',
  'packages/shared-contracts/src/runtime.ts',
  'database/migrations/002_experimental_runtime.ts',
  'database/runtime-tables.ts',
  'database/client.ts',
  'packages/validator/src/index.ts',
  'apps/api/src/runtime-routes.ts',
  'apps/api/src/app.ts',
  'apps/api/src/environment.ts',
  'package-lock.json',
  '../package-lock.json',
  '../backend/config.ts',
  '../backend/service.ts',
  '../backend/server.ts',
  '../backend/research.ts',
  '../backend/tables.ts',
  '../backend/db.ts',
  '../backend/agent.ts',
  '../backend/history.ts',
  '../backend/identity.ts',
  '../backend/management.ts',
  '../backend/gemini.ts',
  '../backend/ai-config.ts',
  '../backend/ollama.ts',
  '../backend/ai-diagnostics.ts',
  '../backend/jerouter.ts',
  '../backend/router-secrets.ts',
  '../shared/contracts.ts',
  '../shared/catalog-display.ts',
  '../database/004_research_prototype.ts',
  '../database/005_identity_and_management.ts',
  '../database/006_ai_provider.ts',
  '../database/007_jerouter.ts',
  '../shared/jerouter.ts',
  '../shared/management.ts',
  '../frontend/Research.tsx',
  '../frontend/AiSettings.tsx',
  '../frontend/JerouterSettings.tsx',
  '../frontend/src.tsx',
  '../frontend/style.css',
  '../frontend/index.html',
  '../vite.config.ts',
  '../scripts/local-config.ts',
  '../scripts/supervisor.ts',
  '../tests/mock-provider.ts',
  'packages/session-runtime/src/plan-store.ts',
  'packages/session-runtime/src/local-policy.ts',
  'packages/session-runtime/src/treatments.ts',
  'packages/shared-contracts/src/treatments.ts',
  'database/migrations/003_local_treatments.ts',
  'apps/api/src/qa-routes.ts',
  'apps/web/src/planner/LocalPlanner.tsx',
  'apps/web/src/planner/client.ts',
  'apps/web/src/planner/planner.css',
  'apps/web/vite.config.ts',
  'packages/domain/src/trip-summary.ts',
  'scripts/local/config.ts',
  'scripts/local/supervisor.ts',
] as const;

// The hashed source files only change with a deploy, which starts a new process, so one result
// per process and policy is enough. Session reads and the per-second trial expiry check call this
// constantly, and re-reading every source file each time is slow on shared hosting.
const loaded = new Map<string, ReturnType<typeof loadRuntimeResources>>();
export function runtimeResources(root: string, policy: RuntimePolicy, localTreatments = false) {
  RuntimePolicySchema.parse(policy);
  const key = `${root}\n${checksum(policy)}\n${localTreatments}`;
  let result = loaded.get(key);
  if (!result) {
    result = loadRuntimeResources(root, policy, localTreatments);
    loaded.set(key, result);
    result.catch(() => loaded.delete(key));
  }
  return result;
}
async function loadRuntimeResources(root: string, policy: RuntimePolicy, localTreatments: boolean) {
  const raw = JSON.parse(
    await readFile(`${root}/config/allocation-n30.v2.json`, 'utf8'),
  ) as unknown;
  const allocation = verifyAllocation(raw);
  const source = await readFile(`${root}/docs/07_session_and_counterbalancing.md`, 'utf8');
  const expected = [
    ...source.matchAll(/^\| (P\d{2}) \| ([ABC]{3}) \| (\d{3}) \| (T[1-4]) \|/gm),
  ].map((m) => ({
    slot_id: m[1]!,
    mode_order: m[2]!,
    scenario_order: m[3]!,
    probe_template: m[4]!,
  }));
  if (checksum(allocation.slots) !== checksum(expected))
    throw new FoundationError('ALLOCATION_SOURCE_MISMATCH');
  const parent = JSON.parse(
    await readFile(`${root}/config/version-manifest.draft.json`, 'utf8'),
  ) as { checksum: string; content: unknown };
  if (checksum(parent.content) !== parent.checksum)
    throw new FoundationError('PARENT_MANIFEST_INVALID');
  const hashes: Record<string, string> = {};
  for (const path of RuntimeSourceFiles)
    hashes[path] = createHash('sha256')
      .update(await readFile(`${root}/${path}`))
      .digest('hex');
  const content = {
    runtime_version: localTreatments ? 'runtime-m4-local-v1' : 'runtime-gemini-prototype-v2-v1',
    local_treatments_enabled: localTreatments,
    local_policy: localTreatments ? LocalPolicyConfig : null,
    status: 'DRAFT',
    synthetic_only: true,
    main_study_enabled: false,
    parent_manifest_checksum: parent.checksum,
    allocation_checksum: allocation.allocation_checksum,
    policy,
    policy_checksum: checksum(policy),
    source_hashes: hashes,
  };
  return { allocation, parent, runtimeManifest: { content, checksum: checksum(content) } };
}
