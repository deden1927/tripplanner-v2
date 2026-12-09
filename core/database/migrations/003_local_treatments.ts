import { sql, type Kysely } from 'kysely';
export async function up(db: Kysely<unknown>) {
  await sql
    .raw(
      `
ALTER TABLE trials DROP CONSTRAINT trials_agent_status_check;
ALTER TABLE trials ADD CONSTRAINT trials_agent_status_check CHECK(agent_status IN ('DISABLED','NOT_IMPLEMENTED','STOPPED','PAUSED','ACTIVE','TAKEN_OVER'));
ALTER TABLE trials DROP CONSTRAINT trials_scheduling_allowed_check;
ALTER TABLE trials ADD CONSTRAINT trials_scheduling_allowed_check CHECK(scheduling_allowed=false OR (mode='C' AND phase='core' AND status='RUNNING' AND agent_status='ACTIVE'));
ALTER TABLE plan_revisions DROP CONSTRAINT plan_revisions_actor_kind_check;
ALTER TABLE plan_revisions ADD CONSTRAINT plan_revisions_actor_kind_check CHECK(actor_kind IN ('HUMAN','SYSTEM','AGENT'));
CREATE TABLE m4_qa_environment (singleton boolean PRIMARY KEY CHECK(singleton=true),scope text NOT NULL CHECK(scope='LOCAL_SYNTHETIC_QA_ONLY'));
CREATE TABLE m4_demo_sessions (session_id uuid PRIMARY KEY REFERENCES sessions(session_id),label text NOT NULL CHECK(label='SYNTHETIC QA — NOT RESEARCH DATA'),requested_mode text NOT NULL CHECK(requested_mode IN ('A','B','C')),requested_scenario text NOT NULL CHECK(requested_scenario IN ('S1','S2','S3')),created_at timestamptz NOT NULL DEFAULT clock_timestamp());
CREATE TABLE m4_agent_controls (trial_id uuid PRIMARY KEY REFERENCES trials(trial_id),authority_epoch integer NOT NULL DEFAULT 0,status text NOT NULL CHECK(status IN ('PAUSED','ACTIVE','TAKEN_OVER')),document_id uuid,client_id uuid,writer_epoch uuid,visible_until timestamptz,next_action_at timestamptz);
CREATE TABLE m4_recommendation_decisions (decision_id uuid PRIMARY KEY,trial_id uuid NOT NULL REFERENCES trials(trial_id),recommendation_id varchar(64) NOT NULL,policy_key varchar(64) NOT NULL,decision text NOT NULL CHECK(decision IN ('SHOWN','ACCEPTED','REJECTED')),command_id uuid NOT NULL,recorded_at timestamptz NOT NULL,UNIQUE(trial_id,recommendation_id,decision));
CREATE TRIGGER immutable_m4_environment BEFORE UPDATE OR DELETE ON m4_qa_environment FOR EACH ROW EXECUTE PROCEDURE m3_immutable();
CREATE TRIGGER immutable_m4_demo BEFORE UPDATE OR DELETE ON m4_demo_sessions FOR EACH ROW EXECUTE PROCEDURE m3_immutable();
CREATE TRIGGER immutable_m4_decision BEFORE UPDATE OR DELETE ON m4_recommendation_decisions FOR EACH ROW EXECUTE PROCEDURE m3_immutable();
`,
    )
    .execute(db);
}
export async function down(db: Kysely<unknown>) {
  await sql
    .raw(
      `DROP TABLE m4_recommendation_decisions; DROP TABLE m4_agent_controls; DROP TABLE m4_demo_sessions; DROP TABLE m4_qa_environment;
ALTER TABLE trials DROP CONSTRAINT trials_scheduling_allowed_check;ALTER TABLE trials ADD CONSTRAINT trials_scheduling_allowed_check CHECK(scheduling_allowed=false);
ALTER TABLE trials DROP CONSTRAINT trials_agent_status_check;ALTER TABLE trials ADD CONSTRAINT trials_agent_status_check CHECK(agent_status IN ('DISABLED','NOT_IMPLEMENTED','STOPPED'));
ALTER TABLE plan_revisions DROP CONSTRAINT plan_revisions_actor_kind_check;ALTER TABLE plan_revisions ADD CONSTRAINT plan_revisions_actor_kind_check CHECK(actor_kind IN ('HUMAN','SYSTEM'));
`,
    )
    .execute(db);
}
