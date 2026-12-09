import { sql, type Kysely } from 'kysely';

// Frozen migration: no imports from live domain contracts. No participant/session/outcome tables.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable('catalog_packs')
    .addColumn('checksum', 'varchar(64)', (c) => c.primaryKey())
    .addColumn('catalog_id', 'varchar(96)', (c) => c.notNull())
    .addColumn('catalog_version', 'varchar(96)', (c) => c.notNull())
    .addColumn('status', 'varchar(16)', (c) => c.notNull().check(sql`status in ('draft','frozen')`))
    .addColumn('purpose', 'varchar(32)', (c) =>
      c.notNull().check(sql`purpose in ('DRAFT_CANDIDATE','TEST_ONLY')`),
    )
    .addColumn('synthetic', 'boolean', (c) => c.notNull().check(sql`synthetic = true`))
    .addColumn('content', 'jsonb', (c) => c.notNull())
    .addUniqueConstraint('catalog_identity_version_unique', ['catalog_id', 'catalog_version'])
    .addCheckConstraint('catalog_checksum_format', sql`checksum ~ '^[a-f0-9]{64}$'`)
    .execute();
  await db.schema
    .createTable('scenario_packs')
    .addColumn('checksum', 'varchar(64)', (c) => c.primaryKey())
    .addColumn('scenario_id', 'varchar(8)', (c) =>
      c.notNull().check(sql`scenario_id in ('S1','S2','S3','X','Y')`),
    )
    .addColumn('scenario_version', 'varchar(96)', (c) => c.notNull())
    .addColumn('catalog_checksum', 'varchar(64)', (c) =>
      c.notNull().references('catalog_packs.checksum'),
    )
    .addColumn('status', 'varchar(16)', (c) => c.notNull().check(sql`status in ('draft','frozen')`))
    .addColumn('purpose', 'varchar(32)', (c) =>
      c.notNull().check(sql`purpose in ('DRAFT_CANDIDATE','TEST_ONLY')`),
    )
    .addColumn('synthetic', 'boolean', (c) => c.notNull().check(sql`synthetic = true`))
    .addColumn('content', 'jsonb', (c) => c.notNull())
    .addUniqueConstraint('scenario_identity_version_unique', ['scenario_id', 'scenario_version'])
    .addCheckConstraint('scenario_checksum_format', sql`checksum ~ '^[a-f0-9]{64}$'`)
    .execute();
  await db.schema
    .createIndex('scenario_catalog_idx')
    .on('scenario_packs')
    .column('catalog_checksum')
    .execute();
  await db.schema
    .createTable('study_versions')
    .addColumn('study_version_id', 'varchar(96)', (c) => c.primaryKey())
    .addColumn('checksum', 'varchar(64)', (c) => c.notNull().unique())
    .addColumn('status', 'varchar(16)', (c) => c.notNull().check(sql`status in ('draft','frozen')`))
    .addColumn('environment', 'varchar(16)', (c) =>
      c.notNull().check(sql`environment in ('development','test')`),
    )
    .addColumn('content', 'jsonb', (c) => c.notNull())
    .execute();
  await db.schema
    .createTable('version_manifests')
    .addColumn('checksum', 'varchar(64)', (c) => c.primaryKey())
    .addColumn('study_version_id', 'varchar(96)', (c) =>
      c.notNull().references('study_versions.study_version_id'),
    )
    .addColumn('content', 'jsonb', (c) => c.notNull())
    .execute();
  await db.schema
    .createIndex('manifest_study_idx')
    .on('version_manifests')
    .column('study_version_id')
    .execute();
  await db.schema
    .createTable('validation_test_records')
    .addColumn('validation_test_id', 'uuid', (c) => c.primaryKey())
    .addColumn('scenario_checksum', 'varchar(64)', (c) =>
      c.notNull().references('scenario_packs.checksum'),
    )
    .addColumn('validator_version', 'varchar(96)', (c) => c.notNull())
    .addColumn('input_state_hash', 'varchar(64)', (c) => c.notNull())
    .addColumn('scope', 'varchar(64)', (c) =>
      c.notNull().check(sql`scope = 'SYNTHETIC_QA_NOT_RESEARCH_OUTCOME'`),
    )
    .addColumn('content', 'jsonb', (c) => c.notNull())
    .addColumn('recorded_at', 'timestamptz', (c) => c.notNull().defaultTo(sql`CURRENT_TIMESTAMP`))
    .execute();
  await db.schema
    .createIndex('validation_scenario_version_idx')
    .on('validation_test_records')
    .columns(['scenario_checksum', 'validator_version'])
    .execute();
  await sql`CREATE FUNCTION reject_foundation_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN RAISE EXCEPTION 'IMMUTABLE_FOUNDATION_RECORD'; END;
  $$`.execute(db);
  for (const table of [
    'catalog_packs',
    'scenario_packs',
    'study_versions',
    'version_manifests',
    'validation_test_records',
  ]) {
    await sql
      .raw(
        `CREATE TRIGGER immutable_foundation BEFORE UPDATE OR DELETE ON ${table} FOR EACH ROW EXECUTE PROCEDURE reject_foundation_mutation()`,
      )
      .execute(db);
  }
}
export async function down(db: Kysely<unknown>): Promise<void> {
  for (const table of [
    'validation_test_records',
    'version_manifests',
    'study_versions',
    'scenario_packs',
    'catalog_packs',
  ]) {
    await db.schema.dropTable(table).execute();
  }
  await sql`DROP FUNCTION reject_foundation_mutation()`.execute(db);
}
