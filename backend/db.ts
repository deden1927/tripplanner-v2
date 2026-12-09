import { sql, type Kysely } from 'kysely';
import type { Database } from '../core/database/client.js';
import { migrator } from '../core/database/migrate.js';
import { seedDrafts } from '../core/database/seeds/drafts.js';
import * as v2 from '../database/004_research_prototype.js';
import * as management from '../database/005_identity_and_management.js';
import * as aiProvider from '../database/006_ai_provider.js';
import * as jeRouter from '../database/007_jerouter.js';
export { createDatabase, type Database } from '../core/database/client.js';
export async function initialize(db: Kysely<Database>, root: string) {
  const first = await migrator(db, 'all').migrateToLatest();
  if (first.error) throw first.error;
  await db.transaction().execute(async (tx) => {
    await sql`select pg_advisory_xact_lock(5175005)`.execute(tx);
    const existing = (
      await sql<{
        study: string | null;
        identity: string | null;
        ai: string | null;
        router: string | null;
      }>`
      select to_regclass('public.v2_studies')::text as study,
             to_regclass('public.v2_participant_identity')::text as identity,
             to_regclass('public.v2_ai_selection')::text as ai,
             to_regclass('public.v2_jerouter_settings')::text as router`.execute(tx)
    ).rows[0]!;
    if (!existing.study) await v2.up(tx);
    if (!existing.identity) await management.up(tx);
    if (!existing.ai) await aiProvider.up(tx);
    if (!existing.router) await jeRouter.up(tx);
  });
  await seedDrafts(db, root);
}
