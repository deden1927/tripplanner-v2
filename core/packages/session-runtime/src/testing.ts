import { FoundationError } from '../../domain/src/index.js';
import type { SessionRuntime } from './runtime.js';

// Never imported by apps/api or apps/web; no HTTP simulation endpoint exists.
export function testArtifactAdapter(runtime: SessionRuntime) {
  if (process.env.NODE_ENV !== 'test' || runtime.options.environment !== 'test')
    throw new FoundationError('TEST_ARTIFACT_ADAPTER_FORBIDDEN', 403);
  return {
    complete: (token: string, evidence: unknown) => runtime.testOnlyArtifact(token, evidence),
  };
}
