import { readFile } from 'node:fs/promises';
import type { Kysely } from 'kysely';
import { createDatabase, type Database } from '../client.js';
import { readDraftScenario } from '../../packages/scenario-engine/src/repository.js';
import { loadResearchConfiguration } from '../../packages/domain/src/configuration.js';
import { checksum } from '../../packages/domain/src/index.js';

export async function seedDrafts(db: Kysely<Database>, root: string) {
  const configuration = loadResearchConfiguration(
    JSON.parse(await readFile(`${root}/config/research.draft.json`, 'utf8')) as unknown,
    'development',
  );
  await db.transaction().execute(async (trx) => {
    for (const id of ['S1', 'S2', 'S3', 'X', 'Y']) {
      const pack = await readDraftScenario(root, id, { environment: 'development' });
      const s = pack.content;
      await trx
        .insertInto('catalog_packs')
        .values({
          checksum: s.catalog_checksum,
          catalog_id: s.catalog.catalog_id,
          catalog_version: s.catalog_version,
          status: s.status,
          purpose: s.purpose,
          synthetic: true,
          content: JSON.stringify(s.catalog),
        })
        .onConflict((oc) => oc.column('checksum').doNothing())
        .execute();
      await trx
        .insertInto('scenario_packs')
        .values({
          checksum: pack.checksum,
          scenario_id: s.scenario_id,
          scenario_version: s.scenario_version,
          catalog_checksum: s.catalog_checksum,
          status: s.status,
          purpose: s.purpose,
          synthetic: true,
          content: JSON.stringify(s),
        })
        .onConflict((oc) => oc.column('checksum').doNothing())
        .execute();
    }
    const manifest = JSON.parse(
      await readFile(`${root}/config/version-manifest.draft.json`, 'utf8'),
    ) as { checksum: string; content: unknown };
    if (checksum(manifest.content) !== manifest.checksum)
      throw new Error('MANIFEST_CHECKSUM_MISMATCH');
    await trx
      .insertInto('study_versions')
      .values({
        study_version_id: configuration.content.study_version_id,
        checksum: configuration.checksum,
        status: 'draft',
        environment: 'development',
        content: JSON.stringify(configuration.content),
      })
      .onConflict((oc) => oc.column('checksum').doNothing())
      .execute();
    await trx
      .insertInto('version_manifests')
      .values({
        checksum: manifest.checksum,
        study_version_id: configuration.content.study_version_id,
        content: JSON.stringify(manifest.content),
      })
      .onConflict((oc) => oc.column('checksum').doNothing())
      .execute();
  });
}
if (process.argv[1]?.endsWith('drafts.ts')) {
  if (process.env.NODE_ENV === 'production') throw new Error('DRAFT_SEED_FORBIDDEN_IN_PRODUCTION');
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL_REQUIRED');
  const db = createDatabase(process.env.DATABASE_URL);
  try {
    await seedDrafts(db, process.cwd());
    console.log('Seeded draft metadata only; no validation results or participant data.');
  } finally {
    await db.destroy();
  }
}
