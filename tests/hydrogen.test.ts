import { afterEach, it, expect, vi } from 'vitest';
import type { Content } from '@google/genai';
import { configuration } from '../backend/config.js';
import { geminiProvider } from '../backend/gemini.js';
import { nativeTurn, boundedHistory } from '../backend/history.js';
import { checksum } from '../core/packages/domain/src/index.js';
afterEach(() => vi.unstubAllGlobals());
it('accepts the explicitly approved Hydrogen model while preserving Flash and rejecting unrelated IDs', () => {
  const config = configuration({ GEMINI_MODEL: 'gemini-4-hydrogen' });
  expect(config.publicConfig.model_id).toBe('gemini-4-hydrogen');
  expect(config.publicConfig.temperature_sent).toBe(false);
  expect(config.publicConfig.thinking_level).toBe('LOW');
  expect(config.publicConfig.max_output_tokens).toBe(2048);
  expect(() => configuration({ GEMINI_MODEL: 'gemini-unapproved-pro' })).toThrow();
  expect(configuration({ GEMINI_MODEL: 'gemini-3.6-flash' }).publicConfig.temperature_sent).toBe(
    true,
  );
});
it('preserves native model parts/signatures and groups parallel tool responses with object envelopes', () => {
  const calls = [
    { id: 'a', name: 'select_transport', args: { slot_id: 'slot', option_id: 'option' } },
    { id: 'b', name: 'list_hotels', args: {} },
  ];
  const content: Content = {
    role: 'model',
    parts: calls.map((functionCall, i) => ({
      functionCall,
      thoughtSignature: 'TEST_OPAQUE_SIGNATURE_' + i,
    })),
  };
  const receipts = calls.map((call, i) => ({
    call_id: call.id,
    status: 'SUCCESS',
    body_hash: checksum({ name: call.name, args: call.args }),
    content: i === 0 ? { status: 'COMMITTED', revision: 1 } : [{ id: 'hotel' }],
  }));
  const history = nativeTurn(
    'QA user',
    [{ round: 0, status: 'RECEIVED', response_content: content }],
    receipts,
  );
  expect(history[1]).toEqual(content);
  expect(history).toHaveLength(3);
  expect(history[2]!.parts).toHaveLength(2);
  expect(history[2]!.parts![1]!.functionResponse!.response).toEqual({ result: [{ id: 'hotel' }] });
  expect(() =>
    nativeTurn('QA user', [{ round: 0, status: 'RECEIVED', response_content: content }], []),
  ).toThrow('GEMINI_HISTORY_INCOMPLETE');
});
it('bounds history by complete turns without cutting a thought signature', () => {
  const earlier: Content[] = [{ role: 'user', parts: [{ text: 'earlier' }] }],
    latest: Content[] = [
      { role: 'model', parts: [{ text: 'latest', thoughtSignature: 'TEST_SIGNATURE' }] },
    ];
  expect(boundedHistory([earlier, latest], JSON.stringify(latest).length)).toEqual(latest);
  expect(boundedHistory([latest], 1)).toEqual([]);
});
it('official SDK request omits sampling for Hydrogen and uses the pinned low thinking/token budget — transport mock only', async () => {
  const requests: { url: string; body: Record<string, unknown> }[] = [];
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    expect(new URL(request.url).hostname).toBe('generativelanguage.googleapis.com');
    expect(request.url).not.toContain('TEST_KEY_NO_NETWORK');
    requests.push({ url: request.url, body: (await request.json()) as Record<string, unknown> });
    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              role: 'model',
              parts: [
                {
                  functionCall: {
                    id: 'test',
                    name: 'respond_to_participant',
                    args: { message: 'Respons QA.', option_ids: [] },
                  },
                  thoughtSignature: 'TEST_SIGNATURE',
                },
              ],
            },
          },
        ],
        modelVersion: 'TEST_ONLY_TRANSPORT',
        usageMetadata: { totalTokenCount: 10 },
      }),
      { headers: { 'Content-Type': 'application/json' } },
    );
  });
  const config = configuration({
    NODE_ENV: 'test',
    GEMINI_MODEL: 'gemini-4-hydrogen',
    GEMINI_API_KEY: 'TEST_KEY_NO_NETWORK',
  });
  const result = await geminiProvider(config).generate(
    [{ role: 'user', parts: [{ text: 'QA request' }] }],
    'QA system',
    new AbortController().signal,
  );
  const generation = requests[0]!.body.generationConfig as Record<string, unknown>;
  expect(generation).not.toHaveProperty('temperature');
  expect(generation.thinkingConfig).toEqual({ thinkingLevel: 'LOW' });
  expect(generation.maxOutputTokens).toBe(2048);
  expect(requests).toHaveLength(1);
  expect(result.content.parts![0]!.thoughtSignature).toBe('TEST_SIGNATURE');
});
