import type { Content } from '@google/genai';
import { z } from 'zod';
import { jeRouterUrl, routerModel, type routerOptions } from '../shared/jerouter.js';
import { declarations, type Provider } from './gemini.js';

export type RouterOptions = z.infer<typeof routerOptions>;
export type RouterFetch = typeof fetch;
export const apiKeyInput = z
  .string()
  .trim()
  .min(8)
  .max(2048)
  .regex(/^[\w.~+\/-]+={0,3}$/);

const tools = declarations
  .filter(({ name }) => name === 'update_itinerary' || name === 'respond_to_participant')
  .map(({ name, description, parametersJsonSchema }) => ({
    type: 'function',
    function: { name, description, parameters: parametersJsonSchema },
  }));

async function request(
  endpoint: '/models' | '/chat/completions',
  key: string,
  signal: AbortSignal,
  fetcher: RouterFetch,
  body?: unknown,
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetcher(jeRouterUrl + endpoint, {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: 'Bearer ' + key,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      redirect: 'error',
      signal,
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new Error(signal.aborted ? 'JEROUTER_TIMEOUT' : 'JEROUTER_NETWORK');
  }

  const value = await response.json().catch(() => null);
  if (signal.aborted) throw new Error('JEROUTER_TIMEOUT');
  if (!response.ok) {
    const detail = JSON.stringify(value?.error ?? '').slice(0, 4000);
    if (response.status === 401) throw new Error('JEROUTER_AUTH_FAILED');
    if (response.status === 403) throw new Error('JEROUTER_ACCESS_DENIED');
    if (
      response.status === 402 ||
      /insufficient_quota|insufficient (balance|credits)/i.test(detail)
    )
      throw new Error('JEROUTER_QUOTA');
    if (response.status === 429) throw new Error('JEROUTER_RATE_LIMIT');
    if (response.status === 408 || response.status === 504) throw new Error('JEROUTER_TIMEOUT');
    if (
      response.status === 404 ||
      /model_not_found|model.*(?:not found|does not exist)/i.test(detail)
    )
      throw new Error('JEROUTER_MODEL_MISSING');
    if (response.status === 400 || response.status === 422) {
      if (/tools?|function.call/i.test(detail)) throw new Error('JEROUTER_TOOLS_UNSUPPORTED');
      throw new Error('JEROUTER_PARAMETERS');
    }
    throw new Error('JEROUTER_SERVICE');
  }
  if (value === null || JSON.stringify(value).includes(key))
    throw new Error('JEROUTER_INVALID_RESPONSE');
  return value;
}

export async function routerModels(key: string, fetcher: RouterFetch = fetch) {
  const value = await request('/models', key, AbortSignal.timeout(12000), fetcher);
  const parsed = z
    .object({ data: z.array(z.unknown()).max(10000) })
    .safeParse(value);
  if (!parsed.success) throw new Error('JEROUTER_INVALID_RESPONSE');
  // The provider list may contain malformed entries (e.g. id "100%"); skip them
  // instead of rejecting every model.
  const entry = z.object({
    id: routerModel,
    context_length: z.number().int().positive().nullish().catch(undefined),
  });
  const models = parsed.data.data.flatMap((item) => {
    const model = entry.safeParse(item);
    return model.success ? [model.data] : [];
  });
  if (models.length === 0) throw new Error('JEROUTER_INVALID_RESPONSE');
  return [...new Map(models.map((model) => [model.id, model])).values()].sort((a, b) =>
    a.id.localeCompare(b.id),
  );
}

export function routerMessages(contents: Content[], system: string) {
  const messages: Record<string, unknown>[] = [{ role: 'system', content: system }];
  for (const content of contents) {
    const parts = content.parts ?? [];
    const text = parts.map((part) => part.text ?? '').join('');
    if (content.role === 'model') {
      const calls = parts.flatMap(({ functionCall }) =>
        functionCall
          ? [
              {
                id: functionCall.id,
                type: 'function',
                function: {
                  name: functionCall.name,
                  arguments: JSON.stringify(functionCall.args ?? {}),
                },
              },
            ]
          : [],
      );
      messages.push({
        role: 'assistant',
        content: text || null,
        ...(calls.length ? { tool_calls: calls } : {}),
      });
    } else {
      if (text) messages.push({ role: 'user', content: text });
      for (const part of parts) {
        if (part.functionResponse)
          messages.push({
            role: 'tool',
            tool_call_id: part.functionResponse.id,
            content: JSON.stringify(part.functionResponse.response),
          });
      }
    }
  }
  return messages;
}

const count = z.number().int().nonnegative().nullish();
const completion = z.object({
  model: routerModel.nullish(),
  usage: z
    .object({ prompt_tokens: count, completion_tokens: count, total_tokens: count })
    .nullish(),
  choices: z
    .array(
      z.object({
        finish_reason: z.string().nullish(),
        message: z.object({
          content: z.string().nullish(),
          tool_calls: z
            .array(
              z.object({
                id: z
                  .string()
                  .min(1)
                  .max(150)
                  .regex(/^[\w.-]+$/),
                type: z.literal('function'),
                function: z.object({ name: z.string(), arguments: z.string().max(16000) }),
              }),
            )
            .max(12)
            .nullish(),
        }),
      }),
    )
    .min(1),
});

async function complete(
  key: string,
  options: RouterOptions,
  messages: unknown,
  signal: AbortSignal,
  fetcher: RouterFetch,
  withTools: boolean,
) {
  const value = await request('/chat/completions', key, signal, fetcher, {
    model: options.model_id,
    messages,
    temperature: options.temperature,
    max_tokens: options.max_output_tokens,
    stream: false,
    ...(withTools ? { tools, tool_choice: 'auto' } : {}),
  });
  const parsed = completion.safeParse(value);
  if (!parsed.success) throw new Error('JEROUTER_INVALID_RESPONSE');
  const choice = parsed.data.choices[0]!;
  if (choice.finish_reason === 'length') throw new Error('JEROUTER_OUTPUT_LIMIT');
  if (choice.finish_reason === 'content_filter') throw new Error('JEROUTER_INVALID_RESPONSE');
  const usage = parsed.data.usage;
  return {
    message: choice.message,
    modelVersion: parsed.data.model ?? null,
    usage: {
      promptTokenCount: usage?.prompt_tokens ?? null,
      candidatesTokenCount: usage?.completion_tokens ?? null,
      totalTokenCount: usage?.total_tokens ?? null,
    },
  };
}

export function jerouterProvider(
  key: string,
  options: RouterOptions,
  fetcher: RouterFetch = fetch,
): Provider {
  return {
    async generate(contents, system, signal) {
      const { message, modelVersion, usage } = await complete(
        key,
        options,
        routerMessages(contents, system),
        signal,
        fetcher,
        true,
      );
      if (!message.tool_calls?.length) throw new Error('JEROUTER_TOOLS_UNSUPPORTED');
      const ids = new Set<string>();
      const parts = message.tool_calls.map((call) => {
        const name = call.function.name;
        if (!tools.some((tool) => tool.function.name === name) || ids.has(call.id))
          throw new Error('JEROUTER_INVALID_TOOL');
        ids.add(call.id);
        const args = safeArguments(call.function.arguments);
        return { functionCall: { id: call.id, name, args } };
      });
      return { content: { role: 'model', parts }, modelVersion, usage };
    },
  };
}
function safeArguments(value: string): Record<string, unknown> {
  try {
    return z.record(z.string(), z.unknown()).parse(JSON.parse(value));
  } catch {
    throw new Error('JEROUTER_INVALID_TOOL');
  }
}

export async function routerConversation(
  key: string,
  options: RouterOptions,
  fetcher: RouterFetch = fetch,
  catalogContext?: string,
) {
  const started = performance.now();
  const result = await complete(
    key,
    options,
    [
      ...(catalogContext
        ? [
            {
              role: 'system',
              content:
                'Gunakan katalog perjalanan fiktif berikut. Jangan menambahkan nama, fasilitas, harga, atau jadwal di luar katalog. ' +
                catalogContext,
            },
          ]
        : []),
      {
        role: 'user',
        content: catalogContext
          ? 'Jawab singkat dalam Bahasa Indonesia. Bandingkan transportasi dan penginapan yang cocok untuk keluarga dengan lansia. Pertimbangkan jadwal, biaya, dan ketentuan pada skenario.'
          : 'Jawab singkat dalam Bahasa Indonesia. Sebutkan tiga pertimbangan umum saat merencanakan perjalanan fiktif bersama lansia.',
      },
    ],
    AbortSignal.timeout(options.timeout_ms),
    fetcher,
    false,
  );
  const text = result.message.content?.trim();
  if (!text) throw new Error('JEROUTER_INVALID_RESPONSE');
  return {
    status: 'CHAT_RECEIVED',
    requested_model: options.model_id,
    response_model: result.modelVersion,
    text,
    usage: result.usage,
    duration_ms: Math.round(performance.now() - started),
  };
}
