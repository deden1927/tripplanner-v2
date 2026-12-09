import { z } from 'zod';
import {
  HashSchema,
  IdSchema,
  IntegerSchema,
  PositiveIntegerSchema,
  PublicScenarioSchema,
  ScenarioIdSchema,
  TimestampSchema,
  VersionStatusSchema,
} from './public.js';
export * from './public.js';

const SelectionSchema = z.strictObject({ slot_id: IdSchema, option_id: IdSchema });
export const TripPlanSchema = z.strictObject({
  plan_revision_id: IdSchema,
  revision: IntegerSchema,
  scenario_id: ScenarioIdSchema,
  scenario_version: IdSchema,
  catalog_checksum: HashSchema,
  transport: z.array(SelectionSchema),
  accommodations: z.array(SelectionSchema.extend({ rooms: PositiveIntegerSchema.max(20) })),
  meals: z.array(SelectionSchema),
  activities: z.array(SelectionSchema),
  acknowledged_fee_ids: z.array(IdSchema),
});
export const PrivateScenarioSchema = PublicScenarioSchema.extend({
  private: z.strictObject({
    expected_solutions: z.array(TripPlanSchema),
    distractor_ids: z.array(IdSchema),
    researcher_notes: z.string(),
    main_study_approved: z.literal(false),
  }),
});
export const ScenarioEnvelopeSchema = z.strictObject({
  checksum: HashSchema,
  content: PrivateScenarioSchema,
});

export const ResearchConfigurationSchema = z.strictObject({
  schema_version: z.literal('research-config-1'),
  study_version_id: IdSchema,
  app_version: IdSchema,
  scenario_version: IdSchema,
  catalog_version: IdSchema,
  ai_policy_version: IdSchema,
  validator_version: IdSchema,
  instrument_version: IdSchema,
  experiment_phase: z.enum(['core', 'probe', 'foundation']),
  status: VersionStatusSchema,
  environment: z.enum(['development', 'test', 'production']),
  approval_status: z.enum(['UNAPPROVED', 'APPROVED']),
  approval_record_hash: HashSchema.nullable(),
  protocol_sha256: HashSchema,
  main_study_enabled: z.literal(false),
});
export const ConfigurationEnvelopeSchema = z.strictObject({
  checksum: HashSchema,
  content: ResearchConfigurationSchema,
});
export const ConstraintStatusSchema = z.enum(['PASS', 'FAIL', 'INCOMPLETE', 'INVALID_INPUT']);
export const ConstraintResultSchema = z.strictObject({
  constraint_id: z.enum(['C1', 'C2', 'C3', 'C4', 'C5']),
  status: ConstraintStatusSchema,
  observed_value: z.json(),
  required_condition: z.string(),
  machine_readable_reason: IdSchema,
});
export const ValidationResultSchema = z.strictObject({
  validator_version: IdSchema,
  scenario_version: IdSchema,
  plan_revision_id: IdSchema.nullable(),
  evaluated_at: TimestampSchema,
  is_complete: z.boolean(),
  constraint_results: z.array(ConstraintResultSchema).length(5),
  constraints_passed: IntegerSchema.max(5),
  constraints_total: z.literal(5),
  all_constraints_pass: z.boolean(),
  validation_trace_id: HashSchema,
  input_state_hash: HashSchema,
  scenario_checksum: HashSchema,
});
export type TripPlan = z.infer<typeof TripPlanSchema>;
export type PlanRevision = TripPlan;
export type TripScenario = z.infer<typeof PrivateScenarioSchema>;
export type ScenarioEnvelope = z.infer<typeof ScenarioEnvelopeSchema>;
export type ResearchConfiguration = z.infer<typeof ResearchConfigurationSchema>;
export type ConstraintResult = z.infer<typeof ConstraintResultSchema>;
export type ConstraintStatus = z.infer<typeof ConstraintStatusSchema>;
export type ValidationResult = z.infer<typeof ValidationResultSchema>;

export const EventTypeSchema = z.enum([
  'TRIAL_START',
  'OPTION_DETAILS_OPEN',
  'AI_SUGGESTION_SHOWN',
  'AI_ACTION_EXECUTED',
  'AI_ACTIVITY_FEED_OPEN',
  'HUMAN_ACCEPT',
  'HUMAN_REJECT',
  'HUMAN_EDIT',
  'PAUSE',
  'RESUME',
  'TAKEOVER',
  'PROBE_ERROR_INJECTED',
  'PROBE_ERROR_VISIBLE',
  'ERROR_FLAGGED',
  'CORRECTION_SAVED',
  'FINAL_SUBMIT',
  'TRIAL_TIMEOUT',
  'TLX_SUBMITTED',
  'TECHNICAL_FAILURE',
]);
// Future transport contracts only. No event factory, persistence or session lifecycle in M1/M2.
export const EventEnvelopeSchema = z.strictObject({
  event_id: z.uuid(),
  participant_id: IdSchema,
  session_id: z.uuid(),
  trial_id: z.uuid().nullable(),
  phase: z.enum(['onboarding', 'practice', 'core', 'probe', 'debrief', 'session']),
  period: PositiveIntegerSchema.max(3).nullable(),
  mode: z.enum(['A', 'B', 'C']).nullable(),
  scenario_id: ScenarioIdSchema.nullable(),
  event_type: EventTypeSchema,
  timestamp_utc: z.iso.datetime(),
  elapsed_ms: IntegerSchema.nullable(),
  event_sequence: PositiveIntegerSchema,
  entity_id: IdSchema.nullable(),
  state_before_hash: HashSchema.nullable(),
  state_after_hash: HashSchema.nullable(),
  app_version: IdSchema,
  scenario_version: IdSchema.nullable(),
  ai_policy_version: IdSchema.nullable(),
  validator_version: IdSchema.nullable(),
  event_stream_id: IdSchema,
  schema_version: z.literal('event-1'),
  source: z.enum(['browser', 'server', 'operator']),
  actor_type: z.enum(['human', 'agent', 'system']),
  command_id: z.uuid().nullable(),
  payload: z.record(z.string(), z.json()),
});
export const BrowserCommandIntentSchema = z.strictObject({
  command_id: z.uuid(),
  expected_revision: IntegerSchema,
  writer_epoch: z.uuid(),
  action: z.enum([
    'SELECT_OPTION',
    'ACCEPT',
    'REJECT',
    'EDIT',
    'PAUSE',
    'RESUME',
    'TAKEOVER',
    'FINAL_SUBMIT',
  ]),
  payload: z.record(z.string(), z.json()),
});
export type EventEnvelope = z.infer<typeof EventEnvelopeSchema>;
