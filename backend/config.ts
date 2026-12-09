import { z } from 'zod';
import { checksum } from '../core/packages/domain/src/index.js';
import { PROMPT_VERSION, TOOL_VERSION, INSTRUMENT_VERSION } from '../shared/contracts.js';
export function configuration(raw: Record<string, string | undefined> = process.env) {
  const env = z
    .object({
      GEMINI_API_KEY: z.string().optional(),
      GEMINI_MODEL: z
        .union([
          z.string().regex(/^gemini-[a-z0-9.-]*flash[a-z0-9.-]*$/),
          z.literal('gemini-4-hydrogen'),
        ])
        .default('gemini-3.6-flash'),
      GEMINI_TEMPERATURE: z.coerce.number().min(0).max(1).default(0.2),
      GEMINI_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(256).max(8192).default(2048),
      GEMINI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(90000).default(45000),
      MAIN_STUDY_ENABLED: z.literal('false').default('false'),
      V2_MOCK_GEMINI: z.enum(['true', 'false']).default('false'),
      NODE_ENV: z.enum(['development', 'test']).default('development'),
    })
    .parse(raw);
  if (env.V2_MOCK_GEMINI === 'true' && env.NODE_ENV !== 'test')
    throw new Error('MOCK_PROVIDER_TEST_ONLY');
  const publicConfig = {
    study_variant: 'GEMINI_CORE_ONLY_V2',
    status: 'DRAFT',
    main_study_enabled: false,
    model_id: env.GEMINI_MODEL,
    temperature: env.GEMINI_TEMPERATURE,
    temperature_sent: env.GEMINI_MODEL !== 'gemini-4-hydrogen',
    thinking_level: env.GEMINI_MODEL === 'gemini-4-hydrogen' ? 'LOW' : 'PROVIDER_DEFAULT',
    history_max_turns: 8,
    history_max_chars: 60000,
    max_output_tokens: env.GEMINI_MAX_OUTPUT_TOKENS,
    timeout_ms: env.GEMINI_TIMEOUT_MS,
    sdk_version: '3.6.0',
    prompt_version: PROMPT_VERSION,
    tool_version: TOOL_VERSION,
    instrument_version: INSTRUMENT_VERSION,
    tlx_scope: 'CORE_AND_OPTIONAL_RECOVERY',
    recovery_before_tlx: true,
    recovery_attempt_limit: 2,
    recovery_limit_ms: 180000,
    agent_tool_limit: 12,
    agent_round_limit: 8,
    agent_run_ms: 120000,
    visibility_lease_ms: 6000,
    review_lease_ms: 5000,
    provider: env.V2_MOCK_GEMINI === 'true' ? 'TEST_ONLY_MOCK' : 'GEMINI',
    core_trial_ms: 900000,
    acceptance_boundary: 'AT_OR_BEFORE',
  } as const;
  return { env, publicConfig, configHash: checksum(publicConfig) };
}
