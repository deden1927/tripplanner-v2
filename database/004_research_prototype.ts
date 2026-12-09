import { sql, type Kysely } from 'kysely';
import type { Database } from '../core/database/client.js';
export async function up(db: Kysely<Database>) {
  await sql
    .raw(
      `
ALTER TABLE stage_artifacts DROP CONSTRAINT stage_artifacts_source_check;
ALTER TABLE stage_artifacts ADD CHECK(source IN ('TEST_SIMULATION','DEVELOPMENT_FORM'));
ALTER TABLE trials ADD COLUMN ai_service_status text NOT NULL DEFAULT 'OK' CHECK(ai_service_status IN ('OK','FAILED'));
CREATE TABLE v2_studies(study_id uuid PRIMARY KEY,cohort_id uuid NOT NULL UNIQUE REFERENCES runtime_cohorts(cohort_id),config_hash text NOT NULL,content jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp());
CREATE TABLE v2_enrollments(participant_id uuid PRIMARY KEY REFERENCES participants(participant_id),session_id uuid NOT NULL UNIQUE REFERENCES sessions(session_id),study_id uuid NOT NULL REFERENCES v2_studies(study_id),participant_code text NOT NULL UNIQUE,consented_at timestamptz NOT NULL,tutorial_completed boolean NOT NULL CHECK(tutorial_completed=true),baseline jsonb NOT NULL,data_scope text NOT NULL CHECK(data_scope IN ('DEVELOPMENT_QA','AUTOMATED_QA')),created_at timestamptz NOT NULL DEFAULT clock_timestamp());
CREATE TABLE v2_forms(response_id uuid PRIMARY KEY,session_id uuid NOT NULL REFERENCES sessions(session_id),participant_id uuid NOT NULL REFERENCES participants(participant_id),trial_id uuid REFERENCES trials(trial_id),stage text NOT NULL,instrument_version text NOT NULL,answers jsonb NOT NULL,raw_tlx double precision CHECK(raw_tlx>=0 AND raw_tlx<=100),response_status text NOT NULL CHECK(response_status IN ('COMPLETE','REFUSED')),response_hash text NOT NULL,recorded_at timestamptz NOT NULL,UNIQUE(session_id,stage));
CREATE TABLE v2_controls(trial_id uuid PRIMARY KEY REFERENCES trials(trial_id),epoch integer NOT NULL DEFAULT 0,status text NOT NULL CHECK(status IN ('PAUSED','ACTIVE','TAKEN_OVER')),client_id uuid,writer_epoch uuid,document_id uuid,visible_until timestamptz,active_turn_id uuid);
CREATE TABLE v2_ai_turns(turn_id uuid PRIMARY KEY,trial_id uuid NOT NULL REFERENCES trials(trial_id),session_id uuid NOT NULL REFERENCES sessions(session_id),command_id uuid NOT NULL,body_hash text NOT NULL,message text NOT NULL,status text NOT NULL CHECK(status IN ('QUEUED','RUNNING','PAUSED','COMPLETED','FAILED','CANCELLED')),epoch integer NOT NULL,config_hash text NOT NULL,response jsonb NOT NULL DEFAULT '{}',error_code text,started_at timestamptz NOT NULL,ended_at timestamptz,UNIQUE(session_id,command_id));
CREATE UNIQUE INDEX v2_one_active_turn ON v2_ai_turns(trial_id) WHERE status IN ('QUEUED','RUNNING');
CREATE TABLE v2_ai_exchanges(exchange_id uuid PRIMARY KEY,turn_id uuid NOT NULL REFERENCES v2_ai_turns(turn_id),round integer NOT NULL,model_id text NOT NULL,model_version text,prompt_version text NOT NULL,sdk_version text NOT NULL,config_hash text NOT NULL,request_content jsonb NOT NULL,response_content jsonb NOT NULL,usage jsonb NOT NULL,status text NOT NULL,started_at timestamptz NOT NULL,ended_at timestamptz NOT NULL,latency_ms integer NOT NULL CHECK(latency_ms>=0));
CREATE TABLE v2_tool_receipts(turn_id uuid NOT NULL REFERENCES v2_ai_turns(turn_id),call_id text NOT NULL,tool_name text NOT NULL,body_hash text NOT NULL,args jsonb NOT NULL,content jsonb NOT NULL,status text NOT NULL,actor text NOT NULL CHECK(actor IN ('AGENT','HUMAN','SYSTEM')),revision integer,recorded_at timestamptz NOT NULL,PRIMARY KEY(turn_id,call_id));
CREATE TABLE v2_proposals(proposal_id uuid PRIMARY KEY,trial_id uuid NOT NULL REFERENCES trials(trial_id),turn_id uuid NOT NULL REFERENCES v2_ai_turns(turn_id),base_revision integer NOT NULL,tool_name text NOT NULL,args jsonb NOT NULL,selections jsonb NOT NULL,created_at timestamptz NOT NULL);
CREATE TABLE v2_proposal_decisions(proposal_id uuid PRIMARY KEY REFERENCES v2_proposals(proposal_id),command_id uuid NOT NULL UNIQUE,decision text NOT NULL CHECK(decision IN ('ACCEPT','REJECT')),revision integer NOT NULL,recorded_at timestamptz NOT NULL);
CREATE TABLE v2_recovery(trial_id uuid PRIMARY KEY REFERENCES trials(trial_id),status text NOT NULL CHECK(status IN ('ACTIVE','ENDED','SKIPPED')),revision integer NOT NULL,selections jsonb NOT NULL,started_at timestamptz NOT NULL,ended_at timestamptz,deadline_at timestamptz NOT NULL,attempts integer NOT NULL DEFAULT 0,last_report jsonb NOT NULL DEFAULT '{}');
CREATE TABLE v2_recovery_attempts(attempt_id uuid PRIMARY KEY,trial_id uuid NOT NULL REFERENCES trials(trial_id),attempt integer NOT NULL,snapshot jsonb NOT NULL,state_hash text NOT NULL,report jsonb NOT NULL,started_at timestamptz NOT NULL,submitted_at timestamptz NOT NULL,elapsed_ms integer NOT NULL CHECK(elapsed_ms>=0),command_id uuid NOT NULL UNIQUE,UNIQUE(trial_id,attempt));
CREATE TABLE v2_observations(interval_id uuid PRIMARY KEY,trial_id uuid NOT NULL REFERENCES trials(trial_id),document_id uuid NOT NULL,kind text NOT NULL CHECK(kind IN ('REVIEW','OPTION')),entity_id text,started_at timestamptz NOT NULL,last_seen_at timestamptz NOT NULL,ended_at timestamptz,quality text NOT NULL CHECK(quality IN ('OBSERVED_PROXY','GAP_CAPPED','BACKGROUND')),server_duration_ms integer CHECK(server_duration_ms>=0));
CREATE UNIQUE INDEX v2_one_observed_interval ON v2_observations(trial_id) WHERE ended_at IS NULL;
CREATE TABLE v2_researcher_sessions(token_hash text PRIMARY KEY,expires_at timestamptz NOT NULL);
CREATE INDEX v2_ai_trial_time ON v2_ai_turns(trial_id,started_at);
CREATE INDEX v2_review_trial ON v2_observations(trial_id);
`,
    )
    .execute(db);
  for (const table of [
    'v2_studies',
    'v2_enrollments',
    'v2_forms',
    'v2_ai_exchanges',
    'v2_tool_receipts',
    'v2_proposals',
    'v2_proposal_decisions',
    'v2_recovery_attempts',
  ])
    await sql
      .raw(
        `CREATE TRIGGER immutable_v2 BEFORE UPDATE OR DELETE ON ${table} FOR EACH ROW EXECUTE PROCEDURE m3_immutable()`,
      )
      .execute(db);
}
export async function down() {
  throw new Error('V2_DESTRUCTIVE_ROLLBACK_DISABLED');
}
