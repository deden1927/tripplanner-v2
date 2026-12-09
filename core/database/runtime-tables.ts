import type { ColumnType, Generated } from 'kysely';
import type { Stage, RuntimePolicy } from '../packages/shared-contracts/src/runtime.js';
type Json = ColumnType<unknown, string, never>;
type Time = ColumnType<Date, Date | string, Date | string>;
type MaybeTime = ColumnType<Date | null, Date | string | null, Date | string | null>;
export interface RuntimeManifestRow {
  checksum: string;
  parent_manifest_checksum: string;
  allocation_checksum: string;
  content: Json;
}
export interface CohortRow {
  cohort_id: string;
  cohort_kind: 'pilot' | 'main';
  synthetic: boolean;
  study_version_id: string;
  manifest_checksum: string;
  runtime_manifest_checksum: string;
  allocation_checksum: string;
  seed_hex: string;
  seed_version: string;
  algorithm: string;
  permutation: Json;
  policy: ColumnType<RuntimePolicy, string, never>;
  created_at: Generated<Date>;
}
export interface SlotRow {
  cohort_id: string;
  slot_id: string;
  position: number;
  mode_order: string;
  scenario_order: string;
  probe_template: 'T1' | 'T2' | 'T3' | 'T4';
}
export interface ParticipantRow {
  participant_id: string;
  cohort_id: string;
  synthetic: boolean;
  status: 'ACTIVE' | 'WITHDRAWN';
  created_at: Generated<Date>;
}
export interface AssignmentRow {
  assignment_id: string;
  participant_id: string;
  cohort_id: string;
  slot_id: string;
  allocation_checksum: string;
  assigned_at: Time;
}
export interface SessionRow {
  session_id: string;
  assignment_id: string;
  participant_id: string;
  cohort_id: string;
  study_version_id: string;
  manifest_checksum: string;
  runtime_manifest_checksum: string;
  stage: Stage;
  stage_revision: number;
  lease_client_id: string | null;
  writer_epoch: string | null;
  lease_expires_at: MaybeTime;
  connection_status: 'CONNECTED' | 'DISCONNECTED' | 'UNKNOWN';
  technical_hold: boolean;
  terminal_reason: string | null;
  event_sequence: number;
  last_event_hash: string | null;
  last_server_at: MaybeTime;
}
export interface CredentialRow {
  credential_id: string;
  session_id: string;
  token_hash: string;
  kind: 'HUMAN' | 'AGENT';
  expires_at: Time;
  revoked_at: MaybeTime;
}
export type TrialStatus =
  'PLANNED' | 'PREPARING' | 'RUNNING' | 'SUBMITTED' | 'TIMED_OUT' | 'TECHNICALLY_ABORTED';
export interface TrialRow {
  ai_service_status: Generated<'OK' | 'FAILED'>;
  trial_id: string;
  session_id: string;
  participant_id: string;
  phase: 'core' | 'probe';
  period: number;
  mode: 'A' | 'B' | 'C';
  scenario_id: string;
  study_version_id: string;
  manifest_checksum: string;
  runtime_manifest_checksum: string;
  scenario_checksum: string;
  validator_version: string;
  scenario_version: string;
  app_version: string;
  ai_policy_version: string;
  status: TrialStatus;
  current_revision: number | null;
  started_at: MaybeTime;
  deadline_at: MaybeTime;
  closed_at: MaybeTime;
  terminal_reason: string | null;
  missing_reason: string | null;
  agent_status: 'DISABLED' | 'NOT_IMPLEMENTED' | 'STOPPED' | 'PAUSED' | 'ACTIVE' | 'TAKEN_OVER';
  scheduling_allowed: boolean;
  event_sequence: number;
  last_event_hash: string | null;
}
export interface PlanRevisionRow {
  plan_revision_id: string;
  trial_id: string;
  revision: number;
  state_hash: string;
  state_before_hash: string | null;
  content: Json;
  actor_kind: 'HUMAN' | 'SYSTEM' | 'AGENT';
  command_id: string | null;
  created_at: Time;
}
export interface SubmissionRow {
  submission_id: string;
  trial_id: string;
  plan_revision_id: string;
  closure_kind: 'HUMAN_SUBMIT' | 'TIMEOUT' | 'TECHNICAL_ABORT';
  actor_kind: 'HUMAN' | 'SYSTEM';
  snapshot: Json;
  state_hash: string;
  admitted_at: Time;
  deadline_at: Time;
  deadline_status: 'WITHIN_DEADLINE' | 'EXPIRED' | 'NOT_APPLICABLE';
  terminal_reason: string;
  verified_task_success: 0 | 1 | null;
  outcome_classification: string;
  scope: 'SYNTHETIC_QA_NOT_RESEARCH_OUTCOME';
}
export interface ValidatorReportRow {
  report_id: string;
  submission_id: string;
  trial_id: string;
  validator_version: string;
  input_state_hash: string;
  content: Json;
}
export interface DomainEventRow {
  event_id: string;
  participant_id: string;
  session_id: string;
  trial_id: string | null;
  event_stream_id: string;
  event_sequence: number;
  event_type: string;
  timestamp_utc: Time;
  state_before_hash: string | null;
  state_after_hash: string | null;
  prev_event_hash: string | null;
  event_hash: string;
  study_version_id: string;
  manifest_checksum: string;
  runtime_manifest_checksum: string;
  content: Json;
}
export interface CommandReceiptRow {
  session_id: string;
  command_id: string;
  body_hash: string;
  content: Json;
  recorded_at: Time;
}
export interface ArtifactRow {
  artifact_id: string;
  session_id: string;
  stage: Stage;
  source: 'TEST_SIMULATION' | 'DEVELOPMENT_FORM';
  synthetic: boolean;
  artifact_hash: string;
  content: Json;
  command_id: string;
  recorded_at: Time;
}
export interface DeviationRow {
  deviation_id: string;
  session_id: string;
  trial_id: string | null;
  code: string;
  severity: 'MINOR' | 'MAJOR';
  content: Json;
  recorded_at: Time;
}
export interface RuntimeTables {
  runtime_manifests: RuntimeManifestRow;
  runtime_cohorts: CohortRow;
  allocation_slots: SlotRow;
  participants: ParticipantRow;
  assignments: AssignmentRow;
  sessions: SessionRow;
  session_credentials: CredentialRow;
  trials: TrialRow;
  plan_revisions: PlanRevisionRow;
  submissions: SubmissionRow;
  validator_reports: ValidatorReportRow;
  domain_events: DomainEventRow;
  command_receipts: CommandReceiptRow;
  stage_artifacts: ArtifactRow;
  technical_deviations: DeviationRow;
}
