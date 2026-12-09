import { sql, type Kysely } from 'kysely';
import type { Database } from '../core/database/client.js';

export async function up(db: Kysely<Database>) {
  await sql`
    CREATE TABLE v2_jerouter_settings (
      singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
      options jsonb NOT NULL,
      credential_version uuid NOT NULL,
      encrypted_key text
    );
  `.execute(db);
}
