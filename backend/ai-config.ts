import { z } from 'zod';
import { checksum } from '../core/packages/domain/src/index.js';
import { safeError, type Config } from './gemini.js';
import { routerErrors, routerOptions } from '../shared/jerouter.js';
import type { RouterOptions } from './jerouter.js';

export const localModel = 'qwen3.5:4b-q4_K_M';
export const ProviderChoice = z.enum(['gemini', 'ollama', 'jerouter']);
export const localOptions = z.object({
  model_id: z.literal(localModel),
  context_length: z.number().int().min(4096).max(16384),
  max_output_tokens: z.number().int().min(256).max(4096),
  temperature: z.number().min(0).max(1),
  thinking_enabled: z.boolean(),
  timeout_ms: z.number().int().min(1000).max(180000),
});
const pinnedOptions = localOptions.extend({
  model_digest: z.string().regex(/^[a-f0-9]{64}$/i),
  ollama_version: z.string().regex(/^[a-z0-9.+-]{1,32}$/i),
});
export type LocalOptions = z.infer<typeof localOptions>;
export type LocalPin = z.infer<typeof pinnedOptions>;

export function localDefaults(env: NodeJS.ProcessEnv = process.env): LocalOptions {
  if (env.OLLAMA_BASE_URL && env.OLLAMA_BASE_URL !== 'http://127.0.0.1:11434')
    throw new Error('OLLAMA_LOOPBACK_REQUIRED');
  return localOptions.parse({
    model_id: env.OLLAMA_MODEL ?? localModel,
    context_length: Number(env.OLLAMA_NUM_CTX ?? 8192),
    max_output_tokens: Number(env.OLLAMA_NUM_PREDICT ?? 1024),
    temperature: Number(env.OLLAMA_TEMPERATURE ?? 0.2),
    thinking_enabled: z.enum(['true', 'false']).parse(env.OLLAMA_THINK ?? 'false') === 'true',
    timeout_ms: Number(env.OLLAMA_TIMEOUT_MS ?? 120000),
  });
}

export function localProfile(base: Config, pin: LocalPin) {
  const publicConfig = {
    ...base.publicConfig,
    ...pinnedOptions.parse(pin),
    study_variant: 'OLLAMA_CORE_ONLY_V2',
    provider: 'OLLAMA',
    temperature_sent: true,
    thinking_level: pin.thinking_enabled ? 'ENABLED' : 'DISABLED',
    history_max_turns: 3,
    history_max_chars: 6000,
    sdk_version: 'OLLAMA_NATIVE_HTTP_V1',
    prompt_version: 'tripplanner-ollama-v2-prompt-1',
    agent_round_limit: 4,
    agent_run_ms: 180000,
    tool_execution: 'NATIVE_TOOL_CALLING',
  } as const;
  return { env: base.env, publicConfig, configHash: checksum(publicConfig) };
}

const routerPin = routerOptions.extend({ credential_version: z.uuid() });
export function routerProfile(base: Config, options: RouterOptions, credentialVersion: string) {
  const publicConfig = {
    ...base.publicConfig,
    ...routerOptions.parse(options),
    credential_version: credentialVersion,
    study_variant: 'JEROUTER_CORE_ONLY_V2',
    provider: 'JEROUTER',
    temperature_sent: true,
    thinking_level: 'PROVIDER_DEFAULT',
    history_max_turns: 3,
    history_max_chars: 12000,
    sdk_version: 'JEROUTER_OPENAI_HTTP_V1',
    prompt_version: 'tripplanner-jerouter-v2-prompt-1',
    agent_round_limit: 4,
    agent_run_ms: 180000,
    tool_execution: 'NATIVE_TOOL_CALLING',
  } as const;
  return { env: base.env, publicConfig, configHash: checksum(publicConfig) };
}
export type StudyConfig =
  Config | ReturnType<typeof localProfile> | ReturnType<typeof routerProfile>;
export function providerError(config: StudyConfig, error: unknown) {
  const code = error instanceof Error ? error.message : '';
  if (config.publicConfig.provider === 'JEROUTER')
    return Object.hasOwn(routerErrors, code) ||
      ['AUTHORITY_REVOKED', 'GROUNDING_REJECTED', 'AGENT_LIMIT', 'PERSONAL_DATA_BLOCKED'].includes(
        code,
      )
      ? code
      : 'JEROUTER_SERVICE';
  if (config.publicConfig.provider !== 'OLLAMA') return safeError(error);
  return /^(?:OLLAMA_(?:UNAVAILABLE|MODEL_MISSING|INFERENCE_FAILED|BUSY|PIN_CHANGED|TIMEOUT|INVALID_RESPONSE|OUTPUT_LIMIT|TOOL_REQUIRED)|AUTHORITY_REVOKED|GROUNDING_REJECTED|AGENT_LIMIT)$/.test(
    code,
  )
    ? code
    : 'OLLAMA_INFERENCE_FAILED';
}
export function resolveProfile(
  base: Config,
  study: { config_hash: string; content: unknown },
): StudyConfig | null {
  if (study.config_hash === base.configHash) return base;
  if (typeof study.content !== 'object' || study.content === null || !('provider' in study.content))
    return null;
  if (study.content.provider === 'JEROUTER') {
    const parsed = routerPin.strip().safeParse(study.content);
    if (!parsed.success) return null;
    const { credential_version, ...options } = parsed.data;
    const profile = routerProfile(base, options, credential_version);
    return profile.configHash === study.config_hash ? profile : null;
  }
  if (study.content.provider !== 'OLLAMA') return null;
  const pin = pinnedOptions.safeParse(study.content);
  if (!pin.success) return null;
  const profile = localProfile(base, pin.data);
  return profile.configHash === study.config_hash ? profile : null;
}
