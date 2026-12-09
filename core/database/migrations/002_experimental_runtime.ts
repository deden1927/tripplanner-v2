import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>) {
  await sql
    .raw(
      `
CREATE TABLE runtime_manifests (
 checksum varchar(64) PRIMARY KEY, parent_manifest_checksum varchar(64) NOT NULL REFERENCES version_manifests(checksum),
 allocation_checksum varchar(64) NOT NULL, content jsonb NOT NULL
);
CREATE TABLE runtime_cohorts (
 cohort_id uuid PRIMARY KEY, cohort_kind text NOT NULL CHECK(cohort_kind IN ('pilot','main')),
 synthetic boolean NOT NULL CHECK(synthetic=true), study_version_id varchar(96) NOT NULL REFERENCES study_versions(study_version_id),
 manifest_checksum varchar(64) NOT NULL REFERENCES version_manifests(checksum),
 runtime_manifest_checksum varchar(64) NOT NULL REFERENCES runtime_manifests(checksum), allocation_checksum varchar(64) NOT NULL,
 seed_hex varchar(64) NOT NULL CHECK(seed_hex ~ '^[a-f0-9]{64}$'),seed_version text NOT NULL,algorithm text NOT NULL,
 permutation jsonb NOT NULL CHECK(jsonb_array_length(permutation)=30),policy jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 CHECK(policy->>'status'='DRAFT' AND policy->>'researcher_approved'='false' AND policy->>'main_study_enabled'='false')
);
CREATE TABLE allocation_slots (
 cohort_id uuid NOT NULL REFERENCES runtime_cohorts(cohort_id),slot_id varchar(3) NOT NULL,
 position integer NOT NULL CHECK(position BETWEEN 0 AND 29),mode_order varchar(3) NOT NULL CHECK(mode_order IN ('ABC','ACB','BAC','BCA','CAB','CBA')),
 scenario_order varchar(3) NOT NULL CHECK(scenario_order IN ('123','132','213','231','312','321')),
 probe_template varchar(2) NOT NULL CHECK(probe_template IN ('T1','T2','T3','T4')),
 PRIMARY KEY(cohort_id,slot_id),UNIQUE(cohort_id,position)
);
CREATE TABLE participants (
 participant_id uuid PRIMARY KEY,cohort_id uuid NOT NULL REFERENCES runtime_cohorts(cohort_id),
 synthetic boolean NOT NULL CHECK(synthetic=true),status text NOT NULL CHECK(status IN ('ACTIVE','WITHDRAWN')),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),UNIQUE(participant_id,cohort_id)
);
CREATE TABLE assignments (
 assignment_id uuid PRIMARY KEY,participant_id uuid NOT NULL,cohort_id uuid NOT NULL,slot_id varchar(3) NOT NULL,
 allocation_checksum varchar(64) NOT NULL,assigned_at timestamptz NOT NULL,
 FOREIGN KEY(participant_id,cohort_id) REFERENCES participants(participant_id,cohort_id),
 FOREIGN KEY(cohort_id,slot_id) REFERENCES allocation_slots(cohort_id,slot_id),
 UNIQUE(cohort_id,participant_id),UNIQUE(cohort_id,slot_id)
);
CREATE TABLE sessions (
 session_id uuid PRIMARY KEY,assignment_id uuid NOT NULL UNIQUE REFERENCES assignments(assignment_id),
 participant_id uuid NOT NULL REFERENCES participants(participant_id),cohort_id uuid NOT NULL REFERENCES runtime_cohorts(cohort_id),
 study_version_id varchar(96) NOT NULL REFERENCES study_versions(study_version_id),
 manifest_checksum varchar(64) NOT NULL REFERENCES version_manifests(checksum),
 runtime_manifest_checksum varchar(64) NOT NULL REFERENCES runtime_manifests(checksum),
 stage text NOT NULL CHECK(stage IN ('CONSENT','SCREENING','BASELINE','TUTORIAL','COMPREHENSION_CHECK','CORE_1_READY','CORE_1_RUNNING','TLX_1','CORE_2_READY','CORE_2_RUNNING','TLX_2','CORE_3_READY','CORE_3_RUNNING','TLX_3','PROBE_1_READY','PROBE_1_RUNNING','PROBE_2_READY','PROBE_2_RUNNING','DEBRIEF','COMPLETE','WITHDRAWN','CLOSED_TECHNICAL','CLOSED_NO_CONSENT','CLOSED_INELIGIBLE')),
 stage_revision integer NOT NULL DEFAULT 0 CHECK(stage_revision>=0),lease_client_id uuid,writer_epoch uuid,lease_expires_at timestamptz,
 connection_status text NOT NULL CHECK(connection_status IN ('CONNECTED','DISCONNECTED','UNKNOWN')),
 technical_hold boolean NOT NULL DEFAULT false,terminal_reason text,
 event_sequence bigint NOT NULL DEFAULT 0,last_event_hash varchar(64),last_server_at timestamptz,
 CHECK((lease_client_id IS NULL AND writer_epoch IS NULL AND lease_expires_at IS NULL) OR (lease_client_id IS NOT NULL AND writer_epoch IS NOT NULL AND lease_expires_at IS NOT NULL))
);
CREATE TABLE session_credentials (
 credential_id uuid PRIMARY KEY,session_id uuid NOT NULL REFERENCES sessions(session_id),token_hash varchar(64) NOT NULL UNIQUE,
 kind text NOT NULL CHECK(kind IN ('HUMAN','AGENT')),expires_at timestamptz NOT NULL,revoked_at timestamptz
);
CREATE INDEX credential_session_idx ON session_credentials(session_id);
CREATE TABLE trials (
 trial_id uuid PRIMARY KEY,session_id uuid NOT NULL REFERENCES sessions(session_id),participant_id uuid NOT NULL REFERENCES participants(participant_id),
 phase text NOT NULL CHECK(phase IN ('core','probe')),period integer NOT NULL CHECK(period BETWEEN 1 AND 3),
 mode char(1) NOT NULL CHECK(mode IN ('A','B','C')),scenario_id varchar(2) NOT NULL,
 study_version_id varchar(96) NOT NULL REFERENCES study_versions(study_version_id),manifest_checksum varchar(64) NOT NULL REFERENCES version_manifests(checksum),
 runtime_manifest_checksum varchar(64) NOT NULL REFERENCES runtime_manifests(checksum),scenario_checksum varchar(64) NOT NULL REFERENCES scenario_packs(checksum),
 validator_version text NOT NULL,scenario_version text NOT NULL,app_version text NOT NULL,ai_policy_version text NOT NULL,
 status text NOT NULL CHECK(status IN ('PLANNED','PREPARING','RUNNING','SUBMITTED','TIMED_OUT','TECHNICALLY_ABORTED')),
 current_revision integer CHECK(current_revision>=0),started_at timestamptz,deadline_at timestamptz,closed_at timestamptz,
 terminal_reason text,missing_reason text,agent_status text NOT NULL CHECK(agent_status IN ('DISABLED','NOT_IMPLEMENTED','STOPPED')),
 scheduling_allowed boolean NOT NULL CHECK(scheduling_allowed=false),event_sequence bigint NOT NULL DEFAULT 0,last_event_hash varchar(64),
 UNIQUE(session_id,phase,period),UNIQUE(session_id,phase,mode),UNIQUE(session_id,phase,scenario_id),
 CHECK((phase='core' AND scenario_id IN ('S1','S2','S3')) OR (phase='probe' AND period<=2 AND mode IN ('B','C') AND scenario_id IN ('X','Y'))),
 CHECK(deadline_at IS NULL OR (started_at IS NOT NULL AND deadline_at>=started_at)),
 CHECK(status IN ('PLANNED','PREPARING') OR (started_at IS NOT NULL AND deadline_at IS NOT NULL AND current_revision IS NOT NULL))
);
CREATE INDEX running_deadline_idx ON trials(deadline_at) WHERE status='RUNNING';
CREATE UNIQUE INDEX one_running_trial_per_session ON trials(session_id) WHERE status='RUNNING';
CREATE INDEX trials_participant_idx ON trials(participant_id);
CREATE TABLE plan_revisions (
 plan_revision_id uuid PRIMARY KEY,trial_id uuid NOT NULL REFERENCES trials(trial_id),revision integer NOT NULL CHECK(revision>=0),
 state_hash varchar(64) NOT NULL,state_before_hash varchar(64),content jsonb NOT NULL,
 actor_kind text NOT NULL CHECK(actor_kind IN ('HUMAN','SYSTEM')),command_id uuid,created_at timestamptz NOT NULL,
 UNIQUE(trial_id,revision),UNIQUE(trial_id,plan_revision_id)
);
ALTER TABLE trials ADD CONSTRAINT trial_current_revision_fk FOREIGN KEY(trial_id,current_revision) REFERENCES plan_revisions(trial_id,revision) DEFERRABLE INITIALLY DEFERRED;
CREATE TABLE submissions (
 submission_id uuid PRIMARY KEY,trial_id uuid NOT NULL UNIQUE REFERENCES trials(trial_id),plan_revision_id uuid NOT NULL,
 closure_kind text NOT NULL CHECK(closure_kind IN ('HUMAN_SUBMIT','TIMEOUT','TECHNICAL_ABORT')),
 actor_kind text NOT NULL CHECK(actor_kind IN ('HUMAN','SYSTEM')),snapshot jsonb NOT NULL,state_hash varchar(64) NOT NULL,
 admitted_at timestamptz NOT NULL,deadline_at timestamptz NOT NULL,
 deadline_status text NOT NULL CHECK(deadline_status IN ('WITHIN_DEADLINE','EXPIRED','NOT_APPLICABLE')),
 terminal_reason text NOT NULL,verified_task_success smallint CHECK(verified_task_success IN (0,1)),outcome_classification text NOT NULL,
 scope text NOT NULL CHECK(scope='SYNTHETIC_QA_NOT_RESEARCH_OUTCOME'),
 FOREIGN KEY(trial_id,plan_revision_id) REFERENCES plan_revisions(trial_id,plan_revision_id),
 CHECK((closure_kind='HUMAN_SUBMIT' AND actor_kind='HUMAN' AND deadline_status='WITHIN_DEADLINE') OR (closure_kind='TIMEOUT' AND actor_kind='SYSTEM' AND deadline_status='EXPIRED') OR (closure_kind='TECHNICAL_ABORT' AND actor_kind='SYSTEM' AND verified_task_success IS NULL)),
 CHECK(verified_task_success IS DISTINCT FROM 1 OR closure_kind='HUMAN_SUBMIT')
);
CREATE TABLE validator_reports (
 report_id uuid PRIMARY KEY,submission_id uuid NOT NULL UNIQUE REFERENCES submissions(submission_id),trial_id uuid NOT NULL UNIQUE REFERENCES trials(trial_id),
 validator_version text NOT NULL,input_state_hash varchar(64) NOT NULL,content jsonb NOT NULL
);
CREATE TABLE domain_events (
 event_id uuid PRIMARY KEY,participant_id uuid NOT NULL REFERENCES participants(participant_id),session_id uuid NOT NULL REFERENCES sessions(session_id),trial_id uuid REFERENCES trials(trial_id),
 event_stream_id varchar(96) NOT NULL,event_sequence bigint NOT NULL CHECK(event_sequence>0),event_type text NOT NULL,timestamp_utc timestamptz NOT NULL,
 state_before_hash varchar(64),state_after_hash varchar(64),prev_event_hash varchar(64),event_hash varchar(64) NOT NULL,
 study_version_id varchar(96) NOT NULL REFERENCES study_versions(study_version_id),manifest_checksum varchar(64) NOT NULL REFERENCES version_manifests(checksum),runtime_manifest_checksum varchar(64) NOT NULL REFERENCES runtime_manifests(checksum),
 content jsonb NOT NULL,UNIQUE(event_stream_id,event_sequence),
 CHECK(event_stream_id=CASE WHEN trial_id IS NULL THEN 'session:'||session_id::text ELSE 'trial:'||trial_id::text END),
 CHECK(content->>'event_id'=event_id::text AND (content->>'event_sequence')::bigint=event_sequence)
);
CREATE INDEX domain_events_session_idx ON domain_events(session_id,timestamp_utc);
CREATE UNIQUE INDEX one_trial_start_event ON domain_events(trial_id) WHERE event_type='TRIAL_START';
CREATE UNIQUE INDEX one_final_submit_event ON domain_events(trial_id) WHERE event_type='FINAL_SUBMIT';
CREATE TABLE command_receipts (
 session_id uuid NOT NULL REFERENCES sessions(session_id),command_id uuid NOT NULL,body_hash varchar(64) NOT NULL,content jsonb NOT NULL,recorded_at timestamptz NOT NULL,
 PRIMARY KEY(session_id,command_id)
);
CREATE TABLE stage_artifacts (
 artifact_id uuid PRIMARY KEY,session_id uuid NOT NULL REFERENCES sessions(session_id),stage text NOT NULL,source text NOT NULL CHECK(source='TEST_SIMULATION'),
 synthetic boolean NOT NULL CHECK(synthetic=true),artifact_hash varchar(64) NOT NULL,content jsonb NOT NULL,command_id uuid NOT NULL,recorded_at timestamptz NOT NULL,
 UNIQUE(session_id,command_id)
);
CREATE TABLE technical_deviations (
 deviation_id uuid PRIMARY KEY,session_id uuid NOT NULL REFERENCES sessions(session_id),trial_id uuid REFERENCES trials(trial_id),
 code text NOT NULL,severity text NOT NULL CHECK(severity IN ('MINOR','MAJOR')),content jsonb NOT NULL,recorded_at timestamptz NOT NULL
);
CREATE INDEX technical_deviation_session_idx ON technical_deviations(session_id,recorded_at);
CREATE FUNCTION m3_immutable() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'IMMUTABLE_RUNTIME_RECORD'; END; $$;
CREATE FUNCTION m3_guard_session() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 IF ROW(NEW.assignment_id,NEW.participant_id,NEW.cohort_id,NEW.study_version_id,NEW.manifest_checksum,NEW.runtime_manifest_checksum) IS DISTINCT FROM ROW(OLD.assignment_id,OLD.participant_id,OLD.cohort_id,OLD.study_version_id,OLD.manifest_checksum,OLD.runtime_manifest_checksum) THEN RAISE EXCEPTION 'SESSION_ASSIGNMENT_IMMUTABLE'; END IF;
 IF OLD.stage IN ('COMPLETE','WITHDRAWN','CLOSED_TECHNICAL','CLOSED_NO_CONSENT','CLOSED_INELIGIBLE') AND NEW.stage<>OLD.stage THEN RAISE EXCEPTION 'SESSION_TERMINAL_IMMUTABLE'; END IF;
 RETURN NEW; END; $$;
CREATE TRIGGER guard_session BEFORE UPDATE ON sessions FOR EACH ROW EXECUTE PROCEDURE m3_guard_session();
CREATE FUNCTION m3_guard_trial() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 IF ROW(NEW.session_id,NEW.participant_id,NEW.phase,NEW.period,NEW.mode,NEW.scenario_id,NEW.scenario_checksum,NEW.validator_version,NEW.study_version_id,NEW.manifest_checksum,NEW.runtime_manifest_checksum,NEW.scenario_version,NEW.app_version,NEW.ai_policy_version) IS DISTINCT FROM ROW(OLD.session_id,OLD.participant_id,OLD.phase,OLD.period,OLD.mode,OLD.scenario_id,OLD.scenario_checksum,OLD.validator_version,OLD.study_version_id,OLD.manifest_checksum,OLD.runtime_manifest_checksum,OLD.scenario_version,OLD.app_version,OLD.ai_policy_version) THEN RAISE EXCEPTION 'TRIAL_ASSIGNMENT_IMMUTABLE'; END IF;
 IF OLD.started_at IS NOT NULL AND ROW(NEW.started_at,NEW.deadline_at) IS DISTINCT FROM ROW(OLD.started_at,OLD.deadline_at) THEN RAISE EXCEPTION 'DEADLINE_IMMUTABLE'; END IF;
 IF NEW.status<>OLD.status AND NOT ((OLD.status='PLANNED' AND NEW.status='PREPARING') OR (OLD.status='PREPARING' AND NEW.status='RUNNING') OR (OLD.status='RUNNING' AND NEW.status IN ('SUBMITTED','TIMED_OUT','TECHNICALLY_ABORTED'))) THEN RAISE EXCEPTION 'TRIAL_TRANSITION_FORBIDDEN'; END IF;
 IF OLD.status IN ('SUBMITTED','TIMED_OUT','TECHNICALLY_ABORTED') AND ROW(NEW.current_revision,NEW.closed_at,NEW.terminal_reason,NEW.missing_reason,NEW.agent_status,NEW.scheduling_allowed) IS DISTINCT FROM ROW(OLD.current_revision,OLD.closed_at,OLD.terminal_reason,OLD.missing_reason,OLD.agent_status,OLD.scheduling_allowed) THEN RAISE EXCEPTION 'TRIAL_TERMINAL_IMMUTABLE'; END IF;
 RETURN NEW; END; $$;
CREATE TRIGGER guard_trial BEFORE UPDATE ON trials FOR EACH ROW EXECUTE PROCEDURE m3_guard_trial();
CREATE FUNCTION m3_verify_closure() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE t trials%ROWTYPE; c submissions%ROWTYPE; p plan_revisions%ROWTYPE; r validator_reports%ROWTYPE; policy jsonb;
BEGIN SELECT * INTO t FROM trials WHERE trial_id=NEW.trial_id;
 IF t.status IN ('SUBMITTED','TIMED_OUT','TECHNICALLY_ABORTED') THEN
   SELECT * INTO c FROM submissions WHERE trial_id=t.trial_id; IF NOT FOUND THEN RAISE EXCEPTION 'TERMINAL_CLOSURE_REQUIRED'; END IF;
   IF (t.status='SUBMITTED' AND c.closure_kind<>'HUMAN_SUBMIT') OR (t.status='TIMED_OUT' AND c.closure_kind<>'TIMEOUT') OR (t.status='TECHNICALLY_ABORTED' AND c.closure_kind<>'TECHNICAL_ABORT') THEN RAISE EXCEPTION 'CLOSURE_KIND_MISMATCH'; END IF;
   SELECT * INTO p FROM plan_revisions WHERE plan_revision_id=c.plan_revision_id;
   IF p.trial_id<>t.trial_id OR p.revision<>t.current_revision OR p.state_hash<>c.state_hash OR p.content<>c.snapshot THEN RAISE EXCEPTION 'CLOSURE_SNAPSHOT_MISMATCH'; END IF;
   SELECT * INTO r FROM validator_reports WHERE submission_id=c.submission_id AND trial_id=t.trial_id;
   IF NOT FOUND THEN RAISE EXCEPTION 'ORIGINAL_VALIDATOR_REPORT_REQUIRED'; END IF;
   IF r.input_state_hash<>c.state_hash OR r.validator_version<>t.validator_version THEN RAISE EXCEPTION 'VALIDATOR_VERSION_OR_HASH_MISMATCH'; END IF;
   IF t.phase='probe' AND c.verified_task_success IS NOT NULL THEN RAISE EXCEPTION 'CORE_PROBE_OUTCOME_CONTAMINATION'; END IF;
   SELECT rc.policy INTO policy FROM runtime_cohorts rc JOIN sessions s ON s.cohort_id=rc.cohort_id WHERE s.session_id=t.session_id;
   IF c.deadline_at<>t.deadline_at THEN RAISE EXCEPTION 'CLOSURE_DEADLINE_MISMATCH'; END IF;
   IF c.closure_kind='HUMAN_SUBMIT' AND NOT (CASE WHEN policy->>'acceptance_boundary'='AT_OR_BEFORE' THEN c.admitted_at<=t.deadline_at ELSE c.admitted_at<t.deadline_at END) THEN RAISE EXCEPTION 'HUMAN_SUBMIT_AFTER_DEADLINE'; END IF;
   IF c.verified_task_success=1 AND NOT COALESCE((t.phase='core' AND c.closure_kind='HUMAN_SUBMIT' AND r.content->>'all_constraints_pass'='true' AND r.content->>'is_complete'='true' AND r.content->>'constraints_passed'='5' AND jsonb_array_length(r.content->'constraint_results')=5),false) THEN RAISE EXCEPTION 'PRIMARY_SUCCESS_INVALID'; END IF;
   IF t.phase='core' AND c.closure_kind='TIMEOUT' AND c.verified_task_success IS DISTINCT FROM 0 THEN RAISE EXCEPTION 'TIMEOUT_SUCCESS_MUST_BE_ZERO'; END IF;
 ELSE IF EXISTS(SELECT 1 FROM submissions WHERE trial_id=t.trial_id) THEN RAISE EXCEPTION 'CLOSURE_WITHOUT_TERMINAL_TRIAL'; END IF; END IF;
 RETURN NULL; END; $$;
CREATE CONSTRAINT TRIGGER verify_trial_closure AFTER INSERT OR UPDATE ON trials DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE PROCEDURE m3_verify_closure();
CREATE CONSTRAINT TRIGGER verify_submission_closure AFTER INSERT ON submissions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE PROCEDURE m3_verify_closure();
CREATE CONSTRAINT TRIGGER verify_report_closure AFTER INSERT ON validator_reports DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE PROCEDURE m3_verify_closure();
`,
    )
    .execute(db);
  for (const table of [
    'runtime_manifests',
    'runtime_cohorts',
    'allocation_slots',
    'assignments',
    'plan_revisions',
    'submissions',
    'validator_reports',
    'domain_events',
    'command_receipts',
    'stage_artifacts',
    'technical_deviations',
  ])
    await sql
      .raw(
        `CREATE TRIGGER immutable_runtime BEFORE UPDATE OR DELETE ON ${table} FOR EACH ROW EXECUTE PROCEDURE m3_immutable()`,
      )
      .execute(db);
}
export async function down(db: Kysely<unknown>) {
  await sql
    .raw(
      `DROP TRIGGER verify_trial_closure ON trials; DROP TRIGGER verify_submission_closure ON submissions; DROP TRIGGER verify_report_closure ON validator_reports; ALTER TABLE trials DROP CONSTRAINT trial_current_revision_fk;`,
    )
    .execute(db);
  for (const table of [
    'technical_deviations',
    'stage_artifacts',
    'command_receipts',
    'domain_events',
    'validator_reports',
    'submissions',
    'plan_revisions',
    'trials',
    'session_credentials',
    'sessions',
    'assignments',
    'participants',
    'allocation_slots',
    'runtime_cohorts',
    'runtime_manifests',
  ])
    await db.schema.dropTable(table).execute();
  await sql
    .raw(
      'DROP FUNCTION m3_verify_closure(); DROP FUNCTION m3_guard_trial(); DROP FUNCTION m3_guard_session(); DROP FUNCTION m3_immutable();',
    )
    .execute(db);
}
