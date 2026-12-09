import { Kysely, PostgresDialect, type ColumnType, type Generated } from 'kysely';
import pg from 'pg';
import type { RuntimeTables } from './runtime-tables.js';
import type { TreatmentTables } from './treatment-tables.js';

type JsonDocument = ColumnType<unknown, string, never>;
interface CatalogPackTable {
  checksum: string;
  catalog_id: string;
  catalog_version: string;
  status: 'draft' | 'frozen';
  purpose: string;
  synthetic: boolean;
  content: JsonDocument;
}
interface ScenarioPackTable {
  checksum: string;
  scenario_id: string;
  scenario_version: string;
  catalog_checksum: string;
  status: 'draft' | 'frozen';
  purpose: string;
  synthetic: boolean;
  content: JsonDocument;
}
interface StudyVersionTable {
  study_version_id: string;
  checksum: string;
  status: 'draft' | 'frozen';
  environment: string;
  content: JsonDocument;
}
interface VersionManifestTable {
  checksum: string;
  study_version_id: string;
  content: JsonDocument;
}
interface ValidationTestTable {
  validation_test_id: string;
  scenario_checksum: string;
  validator_version: string;
  input_state_hash: string;
  scope: 'SYNTHETIC_QA_NOT_RESEARCH_OUTCOME';
  content: JsonDocument;
  recorded_at: Generated<Date>;
}
import type { V2Tables } from '../../backend/tables.js';
export interface Database extends RuntimeTables, TreatmentTables, V2Tables {
  catalog_packs: CatalogPackTable;
  scenario_packs: ScenarioPackTable;
  study_versions: StudyVersionTable;
  version_manifests: VersionManifestTable;
  validation_test_records: ValidationTestTable;
}
export function createDatabase(
  databaseUrl: string,
  timeouts: { connectMs?: number; queryMs?: number } = {},
) {
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    max: 5,
    connectionTimeoutMillis: timeouts.connectMs ?? 2000,
    query_timeout: timeouts.queryMs ?? 5000,
  });
  pool.on('error', () => {
    console.error('POSTGRES_POOL_CONNECTION_LOST');
  });
  return new Kysely<Database>({
    dialect: new PostgresDialect({
      pool,
    }),
  });
}
