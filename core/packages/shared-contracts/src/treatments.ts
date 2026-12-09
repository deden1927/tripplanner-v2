import { z } from 'zod';
export const LOCAL_POLICY_VERSION = 'local-scripted-m4-v1';
export const LocalPolicyConfig = {
  version: LOCAL_POLICY_VERSION,
  status: 'DRAFT',
  source_type: 'SCRIPTED',
  nominal_latency_ms: 1000,
  visibility_lease_ms: 5000,
  main_study_enabled: false,
} as const;
const base = {
  command_id: z.uuid(),
  client_id: z.uuid(),
  writer_epoch: z.uuid(),
  expected_session_revision: z.number().int().nonnegative(),
  trial_id: z.uuid(),
  expected_revision: z.number().int().nonnegative(),
  document_id: z.uuid(),
};
export const TreatmentCommandSchema = z.discriminatedUnion('action', [
  z.strictObject({
    ...base,
    action: z.enum(['PAUSE', 'RESUME', 'TAKEOVER', 'HEARTBEAT', 'RECOVER']),
  }),
  z.strictObject({
    ...base,
    action: z.enum(['HUMAN_ACCEPT', 'HUMAN_REJECT', 'AI_SUGGESTION_SHOWN']),
    recommendation_id: z.string().regex(/^[a-f0-9]{64}$/),
  }),
]);
export type TreatmentCommand = z.infer<typeof TreatmentCommandSchema>;
