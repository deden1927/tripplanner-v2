import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { checksum } from '../packages/domain/src/index.js';
import { ResearchConfigurationSchema } from '../packages/shared-contracts/src/index.js';

export async function draftConfiguration() {
  const protocolHash = createHash('sha256')
    .update(await readFile('PROTOKOL_REVISI_HCI_HUMAN_AI_TASK_DELEGATION_V2.md'))
    .digest('hex');
  const content = ResearchConfigurationSchema.parse({
    schema_version: 'research-config-1',
    study_version_id: 'study-development-gemini-v2-v1',
    app_version: '2.0.0-dev',
    scenario_version: 'scenario-draft-v1',
    catalog_version: 'catalog-draft-v1',
    ai_policy_version: 'gemini-prototype-v2-v1',
    validator_version: 'validator-m2-v1',
    instrument_version: 'tlx-draft-v2-v1',
    experiment_phase: 'core',
    status: 'draft',
    environment: 'development',
    approval_status: 'UNAPPROVED',
    approval_record_hash: null,
    protocol_sha256: protocolHash,
    main_study_enabled: false,
  });
  return { content, checksum: checksum(content) };
}

export async function generateManifest() {
  const configuration = await draftConfiguration();
  const fileHash = async (path: string) =>
    createHash('sha256')
      .update(await readFile(path))
      .digest('hex');
  const packHashes: Record<string, string> = {};
  for (const id of ['S1', 'S2', 'S3', 'X', 'Y']) {
    const pack = JSON.parse(await readFile(`scenarios/drafts/${id}.json`, 'utf8')) as {
      checksum: string;
    };
    packHashes[id] = pack.checksum;
  }
  const content = {
    schema_version: 'manifest-1',
    configuration,
    scenario_checksums: packHashes,
    dependency_lock_sha256: await fileHash('package-lock.json'),
    runtime_node: process.versions.node,
    package_manager: 'npm@12.2.3',
    source_hashes: {
      validator: await fileHash('packages/validator/src/index.ts'),
      scenario_engine: await fileHash('packages/scenario-engine/src/index.ts'),
      contracts: await fileHash('packages/shared-contracts/src/index.ts'),
      public_contracts: await fileHash('packages/shared-contracts/src/public.ts'),
      domain: await fileHash('packages/domain/src/index.ts'),
      database_migration: await fileHash('database/migrations/001_foundation.ts'),
    },
    status: 'draft',
    approval_status: 'UNAPPROVED',
    main_study_enabled: false,
  };
  const envelope = { content, checksum: checksum(content) };
  await mkdir('config', { recursive: true });
  await writeFile('config/research.draft.json', JSON.stringify(configuration, null, 2) + '\n');
  await writeFile('config/version-manifest.draft.json', JSON.stringify(envelope, null, 2) + '\n');
  return envelope;
}
if (process.argv[1]?.endsWith('generate-manifest.ts'))
  console.log(JSON.stringify(await generateManifest(), null, 2));
