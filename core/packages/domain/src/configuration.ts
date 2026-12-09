import { ConfigurationEnvelopeSchema, type Environment } from '../../shared-contracts/src/index.js';
import { checksum, deepFreeze, FoundationError } from './index.js';

export function loadResearchConfiguration(input: unknown, environment: Environment) {
  const parsed = ConfigurationEnvelopeSchema.safeParse(input);
  if (!parsed.success) throw new FoundationError('CONFIGURATION_SCHEMA_INVALID');
  const envelope = parsed.data;
  if (checksum(envelope.content) !== envelope.checksum)
    throw new FoundationError('CONFIGURATION_CHECKSUM_MISMATCH');
  if (envelope.content.environment !== environment)
    throw new FoundationError('CONFIGURATION_ENVIRONMENT_MISMATCH');
  if (
    envelope.content.approval_status !== 'UNAPPROVED' ||
    envelope.content.approval_record_hash !== null
  ) {
    throw new FoundationError('APPROVAL_WORKFLOW_NOT_IMPLEMENTED');
  }
  if (environment === 'production') throw new FoundationError('MAIN_STUDY_NOT_IMPLEMENTED');
  return deepFreeze(envelope);
}
