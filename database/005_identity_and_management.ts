import { sql, type Kysely } from 'kysely';
import type { Database } from '../core/database/client.js';

export async function up(db: Kysely<Database>) {
  await sql
    .raw(
      `
    CREATE TABLE v2_participant_identity (
      participant_id uuid PRIMARY KEY REFERENCES v2_enrollments(participant_id),
      participant_name text NOT NULL CHECK (char_length(participant_name) BETWEEN 1 AND 120 AND participant_name ~ '[^[:space:]]')
    );
    CREATE TABLE v2_retired_slots (
      cohort_id uuid NOT NULL, slot_id varchar(3) NOT NULL,
      PRIMARY KEY (cohort_id, slot_id), FOREIGN KEY (cohort_id, slot_id) REFERENCES allocation_slots(cohort_id, slot_id)
    );
    CREATE TABLE v2_data_management_audit (
      action_id uuid PRIMARY KEY, category text NOT NULL,
      disposition text NOT NULL CHECK (disposition IN ('EXCLUDED', 'PURGED', 'COHORT_CREATED')),
      affected_count integer NOT NULL CHECK (affected_count >= 0), reason text NOT NULL,
      recorded_at timestamptz NOT NULL DEFAULT clock_timestamp()
    );
    CREATE TABLE v2_data_exclusions (
      category text NOT NULL, row_id uuid NOT NULL,
      participant_id uuid NOT NULL REFERENCES participants(participant_id),
      session_id uuid NOT NULL REFERENCES sessions(session_id), trial_id uuid REFERENCES trials(trial_id),
      action_id uuid NOT NULL REFERENCES v2_data_management_audit(action_id),
      PRIMARY KEY (category, row_id)
    );
    CREATE INDEX data_exclusions_participant ON v2_data_exclusions(participant_id);
    CREATE TRIGGER immutable_management_audit BEFORE UPDATE OR DELETE ON v2_data_management_audit FOR EACH ROW EXECUTE PROCEDURE m3_immutable();
    CREATE TRIGGER immutable_retired_slot BEFORE UPDATE OR DELETE ON v2_retired_slots FOR EACH ROW EXECUTE PROCEDURE m3_immutable();

    -- The application opens a transaction for a confirmed QA purge, locks the subject, then
    -- sets a single subject ID. This exception never permits editing evidence or deleting
    -- rows linked to a different participant. Foreign keys remain in force.
    CREATE FUNCTION v2_guard_subject_evidence() RETURNS trigger LANGUAGE plpgsql AS $$
    DECLARE target text; owner_id text; row_value jsonb;
    BEGIN
      IF TG_OP = 'DELETE' THEN
        target := current_setting('tripplanner.qa_purge_subject', true);
        IF target IS NOT NULL AND target <> '' THEN
          row_value := to_jsonb(OLD);
          owner_id := row_value->>'participant_id';
          IF owner_id IS NULL AND row_value ? 'session_id' THEN
            SELECT participant_id::text INTO owner_id FROM sessions WHERE session_id = (row_value->>'session_id')::uuid;
          ELSIF owner_id IS NULL AND row_value ? 'trial_id' THEN
            SELECT participant_id::text INTO owner_id FROM trials WHERE trial_id = (row_value->>'trial_id')::uuid;
          ELSIF owner_id IS NULL AND row_value ? 'turn_id' THEN
            SELECT s.participant_id::text INTO owner_id FROM v2_ai_turns t JOIN sessions s USING (session_id) WHERE t.turn_id = (row_value->>'turn_id')::uuid;
          ELSIF owner_id IS NULL AND row_value ? 'proposal_id' THEN
            SELECT t.participant_id::text INTO owner_id FROM v2_proposals p JOIN trials t USING (trial_id) WHERE p.proposal_id = (row_value->>'proposal_id')::uuid;
          END IF;
          IF owner_id = target AND EXISTS (
            SELECT 1 FROM participants p JOIN runtime_cohorts c USING (cohort_id)
            WHERE p.participant_id::text = target AND p.synthetic AND c.synthetic AND c.cohort_kind = 'pilot'
          ) THEN RETURN OLD; END IF;
        END IF;
      END IF;
      RAISE EXCEPTION 'IMMUTABLE_RUNTIME_RECORD';
    END; $$;
  `,
    )
    .execute(db);
  const groups = {
    immutable_runtime: [
      'assignments',
      'plan_revisions',
      'submissions',
      'validator_reports',
      'domain_events',
      'command_receipts',
      'stage_artifacts',
      'technical_deviations',
    ],
    immutable_v2: [
      'v2_enrollments',
      'v2_forms',
      'v2_ai_exchanges',
      'v2_tool_receipts',
      'v2_proposals',
      'v2_proposal_decisions',
      'v2_recovery_attempts',
    ],
    immutable_m4_demo: ['m4_demo_sessions'],
    immutable_m4_decision: ['m4_recommendation_decisions'],
  };
  for (const [trigger, tables] of Object.entries(groups))
    for (const table of tables) {
      await sql
        .raw(
          `DROP TRIGGER ${trigger} ON ${table}; CREATE TRIGGER ${trigger} BEFORE UPDATE OR DELETE ON ${table} FOR EACH ROW EXECUTE PROCEDURE v2_guard_subject_evidence();`,
        )
        .execute(db);
    }
}
