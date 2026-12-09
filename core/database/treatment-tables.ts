import type { ColumnType, Generated } from 'kysely';
export interface TreatmentTables {
  m4_qa_environment: { singleton: boolean; scope: 'LOCAL_SYNTHETIC_QA_ONLY' };
  m4_demo_sessions: {
    session_id: string;
    label: 'SYNTHETIC QA — NOT RESEARCH DATA';
    requested_mode: 'A' | 'B' | 'C';
    requested_scenario: 'S1' | 'S2' | 'S3';
    created_at: Generated<Date>;
  };
  m4_agent_controls: {
    trial_id: string;
    authority_epoch: Generated<number>;
    status: 'PAUSED' | 'ACTIVE' | 'TAKEN_OVER';
    document_id: string | null;
    client_id: string | null;
    writer_epoch: string | null;
    visible_until: ColumnType<Date | null, Date | null, Date | null>;
    next_action_at: ColumnType<Date | null, Date | null, Date | null>;
  };
  m4_recommendation_decisions: {
    decision_id: string;
    trial_id: string;
    recommendation_id: string;
    policy_key: string;
    decision: 'SHOWN' | 'ACCEPTED' | 'REJECTED';
    command_id: string;
    recorded_at: ColumnType<Date, Date, never>;
  };
}
