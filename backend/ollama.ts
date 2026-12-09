import type { Content } from '@google/genai';
import { z } from 'zod';
import { declarations, type Provider } from './gemini.js';
import { localModel, type LocalOptions, type LocalPin } from './ai-config.js';

const endpoint = 'http://127.0.0.1:11434';
export type OllamaFetch = typeof fetch;
const tagsSchema = z.object({
  models: z.array(
    z.object({
      name: z.string(),
      digest: z.string().regex(/^[a-f0-9]{64}$/i),
      size: z.number().nonnegative(),
      remote_model: z.string().nullish(),
      remote_host: z.string().nullish(),
    }),
  ),
});
const chatSchema = z.object({
  model: z.string(),
  done: z.literal(true),
  done_reason: z.string().optional(),
  message: z.object({
    role: z.literal('assistant'),
    content: z.string().default(''),
    tool_calls: z
      .array(
        z.object({
          function: z.object({
            name: z.string(),
            arguments: z.record(z.string(), z.unknown()),
          }),
        }),
      )
      .default([]),
  }),
  total_duration: z.number().nonnegative().optional(),
  load_duration: z.number().nonnegative().optional(),
  prompt_eval_count: z.number().nonnegative().optional(),
  eval_count: z.number().nonnegative().optional(),
  eval_duration: z.number().nonnegative().optional(),
});
const allowedTools = new Set(['update_itinerary', 'respond_to_participant']);
const tools = declarations
  .filter((t) => allowedTools.has(t.name!))
  .map((t) => ({
    type: 'function',
    function: { name: t.name, description: t.description, parameters: t.parametersJsonSchema },
  }));
let busy = false;

async function request(
  fetcher: OllamaFetch,
  path: '/api/version' | '/api/tags' | '/api/chat',
  signal: AbortSignal,
  body?: unknown,
) {
  try {
    const response = await fetcher(endpoint + path, {
      signal,
      redirect: 'error',
      ...(body === undefined
        ? {}
        : {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(body),
          }),
    });
    if (response.status === 404 && path === '/api/chat') throw new Error('OLLAMA_MODEL_MISSING');
    if (!response.ok) throw new Error('OLLAMA_INFERENCE_FAILED');
    return await response.json();
  } catch (error) {
    if (signal.aborted) throw new Error('OLLAMA_TIMEOUT');
    if (error instanceof Error && error.message.startsWith('OLLAMA_')) throw error;
    throw new Error('OLLAMA_UNAVAILABLE');
  }
}

export async function ollamaHealth(fetcher: OllamaFetch = fetch) {
  const signal = AbortSignal.timeout(2500);
  try {
    const version = z
      .object({ version: z.string() })
      .parse(await request(fetcher, '/api/version', signal)).version;
    const { models } = tagsSchema.parse(await request(fetcher, '/api/tags', signal));
    const local = models.filter(
      (model) => !model.remote_host && !model.remote_model && model.size > 0,
    );
    const selected = local.find((model) => model.name === localModel);
    return {
      status: selected ? ('MODEL_AVAILABLE' as const) : ('MODEL_MISSING' as const),
      version,
      models: local.map(({ name, size }) => ({ name, size })),
      digest: selected?.digest ?? null,
    };
  } catch {
    return { status: 'SERVER_UNAVAILABLE' as const, version: null, models: [], digest: null };
  }
}

export async function verifyLocalPin(
  options: LocalOptions,
  fetcher: OllamaFetch = fetch,
): Promise<LocalPin> {
  const health = await ollamaHealth(fetcher);
  if (health.status === 'SERVER_UNAVAILABLE') throw new Error('OLLAMA_UNAVAILABLE');
  if (!health.digest || !health.version) throw new Error('OLLAMA_MODEL_MISSING');
  return { ...options, model_digest: health.digest, ollama_version: health.version };
}

export function localMessages(contents: Content[], system: string) {
  const messages: Record<string, unknown>[] = [{ role: 'system', content: system }];
  for (const content of contents) {
    const parts = content.parts ?? [];
    const text = parts.map((p) => p.text ?? '').join('');
    const calls = parts.flatMap((p) =>
      p.functionCall
        ? [
            {
              type: 'function',
              function: { name: p.functionCall.name, arguments: p.functionCall.args ?? {} },
            },
          ]
        : [],
    );
    if (content.role === 'model') {
      messages.push({
        role: 'assistant',
        content: text,
        ...(calls.length ? { tool_calls: calls } : {}),
      });
    } else {
      if (text) messages.push({ role: 'user', content: text });
      for (const part of parts)
        if (part.functionResponse)
          messages.push({
            role: 'tool',
            tool_name: part.functionResponse.name,
            content: JSON.stringify(part.functionResponse.response),
          });
    }
  }
  return messages;
}

async function inference(
  pin: LocalPin,
  messages: unknown,
  signal: AbortSignal,
  toolsEnabled: boolean,
  fetcher: OllamaFetch,
) {
  if (busy) throw new Error('OLLAMA_BUSY');
  busy = true;
  try {
    signal.throwIfAborted();
    const observed = await verifyLocalPin(pin, fetcher);
    if (
      observed.model_digest !== pin.model_digest ||
      observed.ollama_version !== pin.ollama_version
    )
      throw new Error('OLLAMA_PIN_CHANGED');
    const raw = await request(fetcher, '/api/chat', signal, {
      model: pin.model_id,
      messages,
      stream: false,
      think: pin.thinking_enabled,
      keep_alive: '2m',
      options: {
        num_ctx: pin.context_length,
        num_predict: pin.max_output_tokens,
        temperature: pin.temperature,
      },
      ...(toolsEnabled ? { tools } : {}),
    });
    const parsed = chatSchema.safeParse(raw);
    if (!parsed.success || parsed.data.model !== pin.model_id)
      throw new Error('OLLAMA_INVALID_RESPONSE');
    if (parsed.data.done_reason === 'length') throw new Error('OLLAMA_OUTPUT_LIMIT');
    return parsed.data;
  } finally {
    busy = false;
  }
}

const ms = (duration?: number) => (duration === undefined ? null : duration / 1_000_000);
function usage(result: z.infer<typeof chatSchema>) {
  return {
    promptTokenCount: result.prompt_eval_count ?? null,
    candidatesTokenCount: result.eval_count ?? null,
    totalTokenCount:
      result.prompt_eval_count !== undefined && result.eval_count !== undefined
        ? result.prompt_eval_count + result.eval_count
        : null,
    ollama_total_ms: ms(result.total_duration),
    ollama_load_ms: ms(result.load_duration),
    ollama_generation_ms: ms(result.eval_duration),
    tokens_per_second:
      result.eval_duration && result.eval_count !== undefined
        ? result.eval_count / (result.eval_duration / 1e9)
        : null,
  };
}

export function ollamaProvider(pin: LocalPin, fetcher: OllamaFetch = fetch): Provider {
  return {
    async generate(contents, system, signal) {
      const result = await inference(pin, localMessages(contents, system), signal, true, fetcher);
      if (!result.message.tool_calls.length) throw new Error('OLLAMA_TOOL_REQUIRED');
      return {
        content: {
          role: 'model',
          parts: result.message.tool_calls.map(({ function: call }) => ({
            functionCall: { name: call.name, args: call.arguments },
          })),
        },
        modelVersion: pin.ollama_version,
        usage: usage(result),
      };
    },
  };
}

export async function ollamaConversation(
  pin: LocalPin,
  messages: { role: string; content: string }[],
  fetcher: OllamaFetch = fetch,
) {
  const result = await inference(
    pin,
    messages,
    AbortSignal.timeout(pin.timeout_ms),
    false,
    fetcher,
  );
  if (!result.message.content.trim()) throw new Error('OLLAMA_INVALID_RESPONSE');
  return { text: result.message.content, usage: usage(result) };
}
