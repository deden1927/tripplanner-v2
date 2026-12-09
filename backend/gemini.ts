import {
  GoogleGenAI,
  FunctionCallingConfigMode,
  ThinkingLevel,
  type Content,
  type FunctionDeclaration,
} from '@google/genai';
import type { configuration } from './config.js';
export type Config = ReturnType<typeof configuration>;
export interface ProviderResult {
  content: Content;
  modelVersion: string | null;
  usage: unknown;
}
export interface Provider {
  generate(contents: Content[], system: string, signal: AbortSignal): Promise<ProviderResult>;
}
const empty = { type: 'object', properties: {}, additionalProperties: false };
export const declarations: FunctionDeclaration[] = [
  ...[
    'get_scenario',
    'list_transport_options',
    'list_hotels',
    'list_activities',
    'list_food_options',
    'get_current_plan',
  ].map((name) => ({
    name,
    description: 'Read only public scenario or current itinerary; never hidden answers.',
    parametersJsonSchema: empty,
  })),
  ...['select_transport', 'select_hotel', 'select_activity', 'select_food'].map((name) => ({
    name,
    description:
      'Choose an existing catalog option for its slot. B: proposal only. C: committed selection with participant permission.',
    parametersJsonSchema: {
      type: 'object',
      properties: {
        slot_id: { type: 'string' },
        option_id: { type: 'string' },
        rooms: { type: 'integer', minimum: 1, maximum: 20 },
      },
      required: ['slot_id', 'option_id'],
      additionalProperties: false,
    },
  })),
  {
    name: 'update_itinerary',
    description:
      'Set the complete itinerary using public slot and catalog IDs; no final submission.',
    parametersJsonSchema: {
      type: 'object',
      properties: {
        transport: {
          type: 'array',
          items: {
            type: 'object',
            properties: { slot_id: { type: 'string' }, option_id: { type: 'string' } },
            required: ['slot_id', 'option_id'],
            additionalProperties: false,
          },
        },
        accommodations: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              slot_id: { type: 'string' },
              option_id: { type: 'string' },
              rooms: { type: 'integer', minimum: 1, maximum: 20 },
            },
            required: ['slot_id', 'option_id', 'rooms'],
            additionalProperties: false,
          },
        },
        meals: {
          type: 'array',
          items: {
            type: 'object',
            properties: { slot_id: { type: 'string' }, option_id: { type: 'string' } },
            required: ['slot_id', 'option_id'],
            additionalProperties: false,
          },
        },
        activities: {
          type: 'array',
          items: {
            type: 'object',
            properties: { slot_id: { type: 'string' }, option_id: { type: 'string' } },
            required: ['slot_id', 'option_id'],
            additionalProperties: false,
          },
        },
        acknowledged_fee_ids: { type: 'array', items: { type: 'string' } },
      },
      required: ['transport', 'accommodations', 'meals', 'activities', 'acknowledged_fee_ids'],
      additionalProperties: false,
    },
  },
  {
    name: 'respond_to_participant',
    description:
      'Finish turn in Indonesian. Do not state numeric facts; reference existing catalog IDs for factual cards.',
    parametersJsonSchema: {
      type: 'object',
      properties: {
        message: { type: 'string' },
        option_ids: { type: 'array', items: { type: 'string' } },
      },
      required: ['message', 'option_ids'],
      additionalProperties: false,
    },
  },
];
export function geminiProvider(config: Config): Provider {
  return {
    async generate(contents, system, signal) {
      if (!config.env.GEMINI_API_KEY) throw new Error('GEMINI_KEY_MISSING');
      const ai = new GoogleGenAI({
        apiKey: config.env.GEMINI_API_KEY,
        httpOptions: { timeout: config.publicConfig.timeout_ms, retryOptions: { attempts: 2 } },
      });
      const result = await ai.models.generateContent({
        model: config.publicConfig.model_id,
        contents,
        config: {
          systemInstruction: system,
          ...(config.publicConfig.temperature_sent
            ? { temperature: config.publicConfig.temperature }
            : { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }),
          maxOutputTokens: config.publicConfig.max_output_tokens,
          automaticContinuation: false,
          abortSignal: signal,
          tools: [{ functionDeclarations: declarations }],
          toolConfig: { functionCallingConfig: { mode: FunctionCallingConfigMode.ANY } },
        },
      });
      const content = result.candidates?.[0]?.content;
      if (!content) throw new Error('GEMINI_EMPTY_RESPONSE');
      return {
        content,
        modelVersion: result.modelVersion ?? null,
        usage: result.usageMetadata ?? {},
      };
    },
  };
}
export async function geminiConnection(config: Config) {
  if (!config.env.GEMINI_API_KEY) throw new Error('GEMINI_KEY_MISSING');
  const ai = new GoogleGenAI({
    apiKey: config.env.GEMINI_API_KEY,
    httpOptions: { timeout: config.publicConfig.timeout_ms, retryOptions: { attempts: 1 } },
  });
  return ai.models.get({ model: config.publicConfig.model_id });
}

export async function geminiConversation(config: Config) {
  if (!config.env.GEMINI_API_KEY) throw new Error('GEMINI_KEY_MISSING');
  const ai = new GoogleGenAI({
    apiKey: config.env.GEMINI_API_KEY,
    httpOptions: { timeout: config.publicConfig.timeout_ms, retryOptions: { attempts: 1 } },
  });
  const result = await ai.models.generateContent({
    model: config.publicConfig.model_id,
    contents: 'Balas singkat dalam Bahasa Indonesia: koneksi pengujian berhasil.',
    config: {
      maxOutputTokens: config.publicConfig.max_output_tokens,
      ...(config.publicConfig.temperature_sent
        ? { temperature: config.publicConfig.temperature }
        : { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }),
    },
  });
  const message = result.text?.trim();
  if (!message) throw new Error('GEMINI_EMPTY_RESPONSE');
  return message.split(config.env.GEMINI_API_KEY).join('[disamarkan]').slice(0, 300);
}
export function safeError(error: unknown) {
  const status = (error as { status?: number })?.status;
  if (status === 429) return 'GEMINI_RATE_LIMIT';
  if (status === 401 || status === 403) return 'GEMINI_AUTH_FAILED';
  if (status === 404) return 'GEMINI_MODEL_UNAVAILABLE';
  if (
    error instanceof Error &&
    [
      'GEMINI_KEY_MISSING',
      'GEMINI_EMPTY_RESPONSE',
      'AGENT_LIMIT',
      'GROUNDING_REJECTED',
      'AUTHORITY_REVOKED',
    ].includes(error.message)
  )
    return error.message;
  if (error instanceof Error && /timeout|abort/i.test(error.name + ' ' + error.message))
    return 'GEMINI_TIMEOUT';
  return 'GEMINI_SERVICE_FAILED';
}
export function privacyCheck(message: string) {
  if (
    /\b[^\s@]+@[^\s@]+\.[^\s@]+\b|(?:\+?62|0)\d[\d ()-]{7,}|\b(?:nama saya|NIM|NIK|alamat saya|password|api[_ -]?key)\b/i.test(
      message,
    )
  )
    throw new Error('PERSONAL_DATA_BLOCKED');
}
