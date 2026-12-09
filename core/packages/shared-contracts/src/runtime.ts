import { z } from 'zod';
import { EventEnvelopeSchema, TripPlanSchema } from './index.js';
import { HashSchema, IntegerSchema, PositiveIntegerSchema } from './public.js';

export const Stages = [
  'CONSENT',
  'SCREENING',
  'BASELINE',
  'TUTORIAL',
  'COMPREHENSION_CHECK',
  'CORE_1_READY',
  'CORE_1_RUNNING',
  'TLX_1',
  'CORE_2_READY',
  'CORE_2_RUNNING',
  'TLX_2',
  'CORE_3_READY',
  'CORE_3_RUNNING',
  'TLX_3',
  'PROBE_1_READY',
  'PROBE_1_RUNNING',
  'PROBE_2_READY',
  'PROBE_2_RUNNING',
  'DEBRIEF',
  'COMPLETE',
  'WITHDRAWN',
  'CLOSED_TECHNICAL',
  'CLOSED_NO_CONSENT',
  'CLOSED_INELIGIBLE',
] as const;
export const StageSchema = z.enum(Stages);
export type Stage = z.infer<typeof StageSchema>;
export const RuntimePolicySchema = z.strictObject({
  policy_version: z.literal('deadline-draft-m3-v1'),
  status: z.literal('DRAFT'),
  researcher_approved: z.literal(false),
  main_study_enabled: z.literal(false),
  clock_basis: z.literal('POSTGRES_SERIALIZED_ADMISSION'),
  interruption_clock: z.literal('CONTINUE'),
  acceptance_boundary: z.enum(['AT_OR_BEFORE', 'STRICTLY_BEFORE']),
  core_trial_ms: PositiveIntegerSchema.max(3_600_000),
  probe_trial_ms: PositiveIntegerSchema.max(3_600_000),
  writer_lease_ms: PositiveIntegerSchema.max(300_000),
  credential_ttl_ms: PositiveIntegerSchema.max(86_400_000),
});
export type RuntimePolicy = z.infer<typeof RuntimePolicySchema>;
export const DraftRuntimePolicy: RuntimePolicy = {
  policy_version: 'deadline-draft-m3-v1',
  status: 'DRAFT',
  researcher_approved: false,
  main_study_enabled: false,
  clock_basis: 'POSTGRES_SERIALIZED_ADMISSION',
  interruption_clock: 'CONTINUE',
  acceptance_boundary: 'AT_OR_BEFORE',
  core_trial_ms: 900_000,
  probe_trial_ms: 420_000,
  writer_lease_ms: 15_000,
  credential_ttl_ms: 86_400_000,
};
export const PlanSelectionsSchema = TripPlanSchema.pick({
  transport: true,
  accommodations: true,
  meals: true,
  activities: true,
  acknowledged_fee_ids: true,
});
const BaseCommand = {
  command_id: z.uuid(),
  client_id: z.uuid(),
  writer_epoch: z.uuid().nullable(),
  expected_session_revision: IntegerSchema,
};
export const RuntimeCommandSchema = z.discriminatedUnion('action', [
  z.strictObject({ ...BaseCommand, action: z.literal('ACQUIRE_WRITER') }),
  z.strictObject({ ...BaseCommand, action: z.literal('PREPARE_TRIAL'), trial_id: z.uuid() }),
  z.strictObject({ ...BaseCommand, action: z.literal('START_TRIAL'), trial_id: z.uuid() }),
  z.strictObject({
    ...BaseCommand,
    action: z.literal('SAVE_PLAN'),
    trial_id: z.uuid(),
    expected_revision: IntegerSchema,
    selections: PlanSelectionsSchema,
  }),
  z.strictObject({
    ...BaseCommand,
    action: z.literal('FINAL_SUBMIT'),
    trial_id: z.uuid(),
    expected_revision: IntegerSchema,
    human_confirmation: z.literal(true),
  }),
  z.strictObject({ ...BaseCommand, action: z.literal('WITHDRAW') }),
  z.strictObject({
    ...BaseCommand,
    action: z.literal('REPORT_INTERRUPTION'),
    reason: z.enum(['NETWORK_INTERRUPTION', 'BROWSER_REFRESH', 'BACKGROUND_GAP']),
  }),
]);
export type RuntimeCommand = z.infer<typeof RuntimeCommandSchema>;
export const ArtifactSchema = z.discriminatedUnion('stage', [
  z.strictObject({
    stage: z.literal('CONSENT'),
    accepted: z.boolean(),
    instrument_version: z.string().min(1),
  }),
  z.strictObject({
    stage: z.literal('SCREENING'),
    eligible: z.boolean(),
    instrument_version: z.string().min(1),
  }),
  z.strictObject({
    stage: z.literal('BASELINE'),
    response_hash: HashSchema,
    instrument_version: z.string().min(1),
  }),
  z.strictObject({
    stage: z.literal('TUTORIAL'),
    completed_modes: z.tuple([z.literal('A'), z.literal('B'), z.literal('C')]),
    instrument_version: z.string().min(1),
  }),
  z.strictObject({
    stage: z.literal('COMPREHENSION_CHECK'),
    passed: z.boolean(),
    instrument_version: z.string().min(1),
  }),
  z.strictObject({
    stage: z.enum(['TLX_1', 'TLX_2', 'TLX_3']),
    trial_id: z.uuid(),
    response_status: z.enum(['COMPLETE', 'REFUSED', 'TECHNICAL_MISSING']),
    response_hash: HashSchema.nullable(),
    instrument_version: z.string().min(1),
  }),
  z.strictObject({
    stage: z.literal('DEBRIEF'),
    disclosure_delivered: z.literal(true),
    response_status: z.enum(['COMPLETE', 'REFUSED', 'TECHNICAL_MISSING']),
    instrument_version: z.string().min(1),
  }),
]);
export type StageArtifact = z.infer<typeof ArtifactSchema>;
export const EventPayloads = {
  AI_CHAT_SENT: z.strictObject({ details: z.record(z.string(), z.json()) }),
  AI_CHAT_RESPONSE: z.strictObject({ details: z.record(z.string(), z.json()) }),
  AI_RECOMMEND: z.strictObject({ details: z.record(z.string(), z.json()) }),
  AGENT_START: z.strictObject({ details: z.record(z.string(), z.json()) }),
  AGENT_TOOL_CALL: z.strictObject({ details: z.record(z.string(), z.json()) }),
  OPTION_DETAILS_OPEN: z.strictObject({ details: z.record(z.string(), z.json()) }),
  OPTION_DETAILS_CLOSE: z.strictObject({ details: z.record(z.string(), z.json()) }),
  REVIEW_OPEN: z.strictObject({ details: z.record(z.string(), z.json()) }),
  REVIEW_CLOSE: z.strictObject({ details: z.record(z.string(), z.json()) }),
  ERROR_FLAGGED: z.strictObject({ details: z.record(z.string(), z.json()) }),
  VALIDATION_RESULT: z.strictObject({ details: z.record(z.string(), z.json()) }),
  RECOVERY_START: z.strictObject({ details: z.record(z.string(), z.json()) }),
  RECOVERY_END: z.strictObject({ details: z.record(z.string(), z.json()) }),
  TLX_SUBMITTED: z.strictObject({ details: z.record(z.string(), z.json()) }),
  TASK_COMPLETE: z.strictObject({ details: z.record(z.string(), z.json()) }),
  HUMAN_EDIT: z.strictObject({ revision: z.number().int(), revision_id: z.uuid() }),
  HUMAN_ACCEPT: z.strictObject({
    recommendation_id: HashSchema,
    policy_key: HashSchema,
    policy_version: z.string(),
    revision: z.number().int(),
  }),
  HUMAN_REJECT: z.strictObject({
    recommendation_id: HashSchema,
    policy_key: HashSchema,
    policy_version: z.string(),
    revision: z.number().int(),
  }),
  AI_SUGGESTION_SHOWN: z.strictObject({
    recommendation_id: HashSchema,
    policy_key: HashSchema,
    policy_version: z.string(),
    revision: z.number().int(),
  }),
  AI_ACTION_EXECUTED: z.strictObject({
    recommendation_id: HashSchema,
    policy_key: HashSchema,
    policy_version: z.string(),
    revision: z.number().int(),
    authority_epoch: z.number().int(),
  }),
  PAUSE: z.strictObject({ authority_epoch: z.number().int(), reason: z.string() }),
  RESUME: z.strictObject({ authority_epoch: z.number().int(), reason: z.string() }),
  TAKEOVER: z.strictObject({ authority_epoch: z.number().int(), reason: z.string() }),
  ASSIGNMENT_CREATED: z.strictObject({
    assignment_id: z.uuid(),
    slot_id: z.string(),
    allocation_checksum: HashSchema,
  }),
  SESSION_CREATED: z.strictObject({ assignment_id: z.uuid(), synthetic: z.literal(true) }),
  CREDENTIAL_ISSUED: z.strictObject({ credential_id: z.uuid(), kind: z.enum(['HUMAN', 'AGENT']) }),
  STAGE_ARTIFACT_RECORDED: z.strictObject({
    artifact_id: z.uuid(),
    artifact_hash: HashSchema,
    stage: StageSchema,
    source: z.enum(['TEST_SIMULATION', 'DEVELOPMENT_FORM']),
  }),
  SESSION_STAGE_CHANGED: z.strictObject({ from: StageSchema, to: StageSchema, reason: z.string() }),
  LEASE_ACQUIRED: z.strictObject({
    client_id: z.uuid(),
    writer_epoch: z.uuid(),
    expires_at: z.iso.datetime(),
  }),
  TRIAL_PREPARING: z.strictObject({ trial_id: z.uuid() }),
  TRIAL_START: z.strictObject({
    deadline_at: z.iso.datetime(),
    policy_checksum: HashSchema,
    revision: IntegerSchema,
  }),
  PLAN_REVISION_SAVED: z.strictObject({ revision: IntegerSchema, revision_id: z.uuid() }),
  FINAL_SUBMIT: z.strictObject({
    submission_id: z.uuid(),
    revision: IntegerSchema,
    deadline_status: z.literal('WITHIN_DEADLINE'),
  }),
  TRIAL_TIMEOUT: z.strictObject({ submission_id: z.uuid(), deadline_at: z.iso.datetime() }),
  TECHNICAL_FAILURE: z.strictObject({
    deviation_id: z.uuid(),
    reason: z.string(),
    severity: z.enum(['MINOR', 'MAJOR']),
  }),
  TECHNICAL_HOLD_CLEARED: z.strictObject({ reason: z.literal('OPERATOR_RECONCILIATION') }),
  COMMAND_REJECTED: z.strictObject({ reason: z.string() }),
  COMMAND_CONFLICT: z.strictObject({
    original_body_hash: HashSchema,
    reused_body_hash: HashSchema,
  }),
  SESSION_WITHDRAWN: z.strictObject({ reason: z.literal('SYNTHETIC_WITHDRAWAL') }),
} as const;
export type M3EventType = keyof typeof EventPayloads;
export const RuntimeEventSchema = EventEnvelopeSchema.extend({
  event_type: z.enum(Object.keys(EventPayloads) as [M3EventType, ...M3EventType[]]),
  study_version_id: z.string(),
  manifest_checksum: HashSchema,
  runtime_manifest_checksum: HashSchema,
  prev_event_hash: HashSchema.nullable(),
  event_hash: HashSchema,
  payload_version: z.literal('m3-payload-1'),
}).superRefine((value, ctx) => {
  if (!EventPayloads[value.event_type].safeParse(value.payload).success)
    ctx.addIssue({ code: 'custom', message: 'DOMAIN_EVENT_PAYLOAD_INVALID' });
});
export type M3DomainEvent = z.infer<typeof RuntimeEventSchema>;
