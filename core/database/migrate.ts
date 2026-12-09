import { Migrator, NO_MIGRATIONS } from 'kysely/migration';
import { createDatabase, type Database } from './client.js';
import type { Kysely } from 'kysely';
import * as foundation from './migrations/001_foundation.js';
import * as runtime from './migrations/002_experimental_runtime.js';
import * as treatments from './migrations/003_local_treatments.js';

export function migrator(
  db: Kysely<Database>,
  scope: 'all' | 'foundation' | 'runtime' | 'treatments' = 'runtime',
) {
  return new Migrator({
    db,
    provider: {
      async getMigrations() {
        return scope === 'foundation'
          ? { '001_foundation': foundation }
          : {
              '001_foundation': foundation,
              '002_experimental_runtime': runtime,
              ...(scope === 'treatments' || scope === 'all'
                ? { '003_local_treatments': treatments }
                : {}),
            };
      },
    },
  });
}
export async function migrate(databaseUrl: string, direction: 'up' | 'down') {
  const db = createDatabase(databaseUrl);
  try {
    const runner = migrator(db, 'treatments');
    const result =
      direction === 'up' ? await runner.migrateToLatest() : await runner.migrateTo(NO_MIGRATIONS);
    if (result.error) throw result.error;
    return result.results ?? [];
  } finally {
    await db.destroy();
  }
}
if (process.argv[1]?.endsWith('migrate.ts')) {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL_REQUIRED');
  const direction = process.argv[2];
  if (direction !== 'up' && direction !== 'down') throw new Error('MIGRATION_DIRECTION_REQUIRED');
  console.log(JSON.stringify(await migrate(databaseUrl, direction)));
}
