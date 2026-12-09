import type { ColumnType, Generated } from 'kysely';
type J = ColumnType<unknown, string, string>;
type D = ColumnType<Date, Date, Date>;
export interface V2Tables {
  v2_participant_identity: { participant_id: string; participant_name: string };
  v2_retired_slots: { cohort_id: string; slot_id: string };
  v2_data_management_audit: {
    action_id: string;
    category: string;
    disposition: 'EXCLUDED' | 'PURGED' | 'COHORT_CREATED';
    affected_count: number;
    reason: string;
    recorded_at: Generated<Date>;
  };
  v2_data_exclusions: {
    category: string;
    row_id: string;
    participant_id: string;
    session_id: string;
    trial_id: string | null;
    action_id: string;
  };
  v2_studies: {
    study_id: string;
    cohort_id: string;
    config_hash: string;
    content: J;
    created_at: Generated<Date>;
  };
  v2_ai_selection: { singleton: Generated<boolean>; study_id: string };
  v2_enrollments: {
    participant_id: string;
    session_id: string;
    study_id: string;
    participant_code: string;
    consented_at: D;
    tutorial_completed: boolean;
    baseline: J;
    data_scope: 'DEVELOPMENT_QA' | 'AUTOMATED_QA';
    created_at: Generated<Date>;
  };
  v2_forms: {
    response_id: string;
    session_id: string;
    participant_id: string;
    trial_id: string | null;
    stage: string;
    instrument_version: string;
    answers: J;
    raw_tlx: number | null;
    response_status: 'COMPLETE' | 'REFUSED';
    response_hash: string;
    recorded_at: D;
  };
  v2_controls: {
    trial_id: string;
    epoch: Generated<number>;
    status: 'PAUSED' | 'ACTIVE' | 'TAKEN_OVER';
    client_id: string | null;
    writer_epoch: string | null;
    document_id: string | null;
    visible_until: ColumnType<Date | null, Date | null, Date | null>;
    active_turn_id: string | null;
  };
  v2_ai_turns: {
    turn_id: string;
    trial_id: string;
    session_id: string;
    command_id: string;
    body_hash: string;
    message: string;
    status: 'QUEUED' | 'RUNNING' | 'PAUSED' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
    epoch: number;
    config_hash: string;
    response: J;
    error_code: string | null;
    started_at: D;
    ended_at: ColumnType<Date | null, Date | null, Date | null>;
  };
  v2_ai_exchanges: {
    exchange_id: string;
    turn_id: string;
    round: number;
    model_id: string;
    model_version: string | null;
    prompt_version: string;
    sdk_version: string;
    config_hash: string;
    request_content: J;
    response_content: J;
    usage: J;
    status: string;
    started_at: D;
    ended_at: D;
    latency_ms: number;
  };
  v2_tool_receipts: {
    turn_id: string;
    call_id: string;
    tool_name: string;
    body_hash: string;
    args: J;
    content: J;
    status: string;
    actor: 'AGENT' | 'HUMAN' | 'SYSTEM';
    revision: number | null;
    execution_ms: ColumnType<number | null, number | null | undefined, never>;
    recorded_at: D;
  };
  v2_proposals: {
    proposal_id: string;
    trial_id: string;
    turn_id: string;
    base_revision: number;
    tool_name: string;
    args: J;
    selections: J;
    created_at: D;
  };
  v2_proposal_decisions: {
    proposal_id: string;
    command_id: string;
    decision: 'ACCEPT' | 'REJECT';
    revision: number;
    recorded_at: D;
  };
  v2_recovery: {
    trial_id: string;
    status: 'ACTIVE' | 'ENDED' | 'SKIPPED';
    revision: number;
    selections: J;
    started_at: D;
    ended_at: ColumnType<Date | null, Date | null, Date | null>;
    deadline_at: D;
    attempts: number;
    last_report: J;
  };
  v2_recovery_attempts: {
    attempt_id: string;
    trial_id: string;
    attempt: number;
    snapshot: J;
    state_hash: string;
    report: J;
    started_at: D;
    submitted_at: D;
    elapsed_ms: number;
    command_id: string;
  };
  v2_observations: {
    interval_id: string;
    trial_id: string;
    document_id: string;
    kind: 'REVIEW' | 'OPTION';
    entity_id: string | null;
    started_at: D;
    last_seen_at: D;
    ended_at: ColumnType<Date | null, Date | null, Date | null>;
    quality: 'OBSERVED_PROXY' | 'GAP_CAPPED' | 'BACKGROUND';
    server_duration_ms: number | null;
  };
  v2_researcher_sessions: { token_hash: string; expires_at: D };
  v2_jerouter_settings: {
    singleton: Generated<boolean>;
    options: J;
    credential_version: string;
    encrypted_key: string | null;
  };
}
