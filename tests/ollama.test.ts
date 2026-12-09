import { expect, it } from 'vitest';
import { localDefaults } from '../backend/ai-config.js';
import {
  localMessages,
  ollamaProvider,
  verifyLocalPin,
  type OllamaFetch,
} from '../backend/ollama.js';

const tag = 'qwen3.5:4b-q4_K_M';
const digest = 'a'.repeat(64);
const options = localDefaults({});
const inventory: OllamaFetch = async (url) =>
  Response.json(
    String(url).endsWith('/version')
      ? { version: '0.40.18' }
      : { models: [{ name: tag, digest, size: 100 }] },
  );

it('pins a local digest and refuses a changed or remote model without sending a chat request', async () => {
  const pin = await verifyLocalPin(options, inventory);
  expect(pin.model_digest).toBe(digest);
  const changed: OllamaFetch = async (url) => {
    expect(String(url).endsWith('/chat')).toBe(false);
    return Response.json(
      String(url).endsWith('/version')
        ? { version: '0.40.18' }
        : { models: [{ name: tag, digest: 'b'.repeat(64), size: 100 }] },
    );
  };
  await expect(
    ollamaProvider(pin, changed).generate([], 'prompt', AbortSignal.timeout(1000)),
  ).rejects.toThrow('OLLAMA_PIN_CHANGED');
  const cloud: OllamaFetch = async (url) =>
    Response.json(
      String(url).endsWith('/version')
        ? { version: '0.40.18' }
        : { models: [{ name: tag, digest, size: 100, remote_host: 'https://ollama.com' }] },
    );
  await expect(verifyLocalPin(options, cloud)).rejects.toThrow('OLLAMA_MODEL_MISSING');
  expect(() => localDefaults({ OLLAMA_BASE_URL: 'https://ollama.com' })).toThrow(
    'OLLAMA_LOOPBACK_REQUIRED',
  );
});

it('uses native Ollama messages and models only the measured statistics', async () => {
  const pin = await verifyLocalPin(options, inventory);
  const history = [
    { role: 'user', parts: [{ text: 'Pilih penginapan' }] },
    { role: 'model', parts: [{ functionCall: { name: 'update_itinerary', args: {} } }] },
    {
      role: 'user',
      parts: [
        { functionResponse: { name: 'update_itinerary', response: { status: 'COMMITTED' } } },
      ],
    },
  ];
  expect(localMessages(history, 'fiktif').at(-1)).toMatchObject({
    role: 'tool',
    tool_name: 'update_itinerary',
    content: '{"status":"COMMITTED"}',
  });
  const transport: OllamaFetch = async (url, init) => {
    if (!String(url).endsWith('/chat')) return inventory(url, init);
    expect(String(url)).toBe('http://127.0.0.1:11434/api/chat');
    expect(init?.redirect).toBe('error');
    const body = JSON.parse(String(init?.body));
    expect(body).toMatchObject({
      model: tag,
      stream: false,
      think: false,
      options: { num_ctx: 8192, num_predict: 1024, temperature: 0.2 },
    });
    expect(body.tools.map((tool: { function: { name: string } }) => tool.function.name)).toEqual([
      'update_itinerary',
      'respond_to_participant',
    ]);
    return Response.json({
      model: tag,
      done: true,
      message: {
        role: 'assistant',
        tool_calls: [
          {
            function: {
              name: 'respond_to_participant',
              arguments: { message: 'Silakan periksa pilihan.', option_ids: [] },
            },
          },
        ],
      },
      eval_count: 5,
      eval_duration: 500000000,
    });
  };
  const result = await ollamaProvider(pin, transport).generate(
    history,
    'fiktif',
    AbortSignal.timeout(1000),
  );
  expect(result.content.parts?.[0]?.functionCall?.name).toBe('respond_to_participant');
  expect(result.usage).toMatchObject({ totalTokenCount: null, tokens_per_second: 10 });
});
