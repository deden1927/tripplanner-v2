import { sql, type Kysely } from 'kysely';
import type { Database } from '../core/database/client.js';

export async function up(db: Kysely<Database>) {
  await sql`
    CREATE TABLE v2_ai_selection (
      singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
      study_id uuid NOT NULL REFERENCES v2_studies (study_id)
    );
    ALTER TABLE v2_tool_receipts ADD COLUMN execution_ms integer CHECK (execution_ms >= 0);
  `.execute(db);
}
