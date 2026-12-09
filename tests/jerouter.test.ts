import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import {
  jerouterProvider,
  routerConversation,
  routerModels,
  type RouterFetch,
} from '../backend/jerouter.js';
import { RouterSecrets } from '../backend/router-secrets.js';
import { toolResponse } from '../backend/agent.js';
import { routerDefaults } from '../shared/jerouter.js';

const key = 'fixture-jerouter-key-no-remote-account';
const url = 'https://je.jerouter.web.id/v1';
const choice = (content: unknown, reason = 'stop') =>
  Response.json({
    model: 'fixture-reported-model',
    usage: { prompt_tokens: 4, completion_tokens: 3, total_tokens: 7 },
    choices: [{ finish_reason: reason, message: content }],
  });

it('retrieves the real contract dynamically and classifies sanitized authenticated errors — intercepted network', async () => {
  const fetcher: RouterFetch = async (target, init) => {
    expect(String(target)).toBe(url + '/models');
    expect(init?.redirect).toBe('error');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer ' + key);
    expect(init?.body).toBeUndefined();
    return Response.json({
      data: [{ id: 'second-model' }, { id: 'first-model', context_length: 2000 }],
    });
  };
  await expect(routerModels(key, fetcher)).resolves.toEqual([
    { id: 'first-model', context_length: 2000 },
    { id: 'second-model' },
  ]);
  for (const [status, code] of [
    [401, 'AUTH_FAILED'],
    [403, 'ACCESS_DENIED'],
    [402, 'QUOTA'],
    [429, 'RATE_LIMIT'],
    [504, 'TIMEOUT'],
  ] as const) {
    await expect(
      routerModels(key, async () => Response.json({ error: { message: key } }, { status })),
    ).rejects.toThrow('JEROUTER_' + code);
  }
  await expect(
    routerModels(key, async () => Response.json({ data: [{ id: key }] })),
  ).rejects.toThrow('JEROUTER_INVALID_RESPONSE');
  await expect(
    routerModels(key, async () => Response.json({ data: [{ id: 'good-model' }, { id: '100%' }] })),
  ).resolves.toEqual([{ id: 'good-model' }]);
  await expect(routerModels(key, async () => new Response('invalid-json'))).rejects.toThrow(
    'JEROUTER_INVALID_RESPONSE',
  );
});

it('maps requested/reported models and rebuilds native tool history without forwarding credentials in the body', async () => {
  const fetcher: RouterFetch = async (target, init) => {
    expect(String(target)).toBe(url + '/chat/completions');
    const body = JSON.parse(String(init?.body));
    expect(String(init?.body)).not.toContain(key);
    expect(body).toMatchObject({
      model: routerDefaults.model_id,
      max_tokens: 4096,
      temperature: 0.2,
      stream: false,
    });
    if (body.tools) {
      expect(body.tools.map(({ function: fn }: { function: { name: string } }) => fn.name)).toEqual(
        ['update_itinerary', 'respond_to_participant'],
      );
      expect(body.messages.at(-1)).toMatchObject({ role: 'tool', tool_call_id: 'previous_call' });
      expect(body.messages.at(-2).tool_calls[0]).toMatchObject({
        id: 'previous_call',
        function: { arguments: '{}' },
      });
      return choice(
        {
          content: null,
          tool_calls: [
            {
              id: 'new_call',
              type: 'function',
              function: {
                name: 'respond_to_participant',
                arguments: '{"message":"Periksa pilihan.","option_ids":[]}',
              },
            },
          ],
        },
        'tool_calls',
      );
    }
    return choice({ content: 'Pertimbangkan akses, waktu dan kenyamanan.' });
  };
  await expect(routerConversation(key, routerDefaults, fetcher)).resolves.toMatchObject({
    status: 'CHAT_RECEIVED',
    response_model: 'fixture-reported-model',
    usage: { totalTokenCount: 7 },
  });
  const next = await jerouterProvider(key, routerDefaults, fetcher).generate(
    [
      {
        role: 'model',
        parts: [{ functionCall: { id: 'previous_call', name: 'update_itinerary', args: {} } }],
      },
      toolResponse('update_itinerary', 'previous_call', { status: 'COMMITTED' }),
    ],
    'public fixture',
    AbortSignal.timeout(500),
  );
  expect(next.content.parts?.[0]?.functionCall).toMatchObject({
    id: 'new_call',
    args: { message: 'Periksa pilihan.', option_ids: [] },
  });
  await expect(
    jerouterProvider(key, routerDefaults, async () => choice({ content: 'Tulisan saja' })).generate(
      [],
      'fixture',
      AbortSignal.timeout(500),
    ),
  ).rejects.toThrow('JEROUTER_TOOLS_UNSUPPORTED');
  await expect(
    routerConversation(key, routerDefaults, async () => choice({ content: 'Terpotong' }, 'length')),
  ).rejects.toThrow('JEROUTER_OUTPUT_LIMIT');
  await expect(
    jerouterProvider(key, routerDefaults, async () =>
      choice({
        tool_calls: [
          {
            id: 'bad',
            type: 'function',
            function: { name: 'shell', arguments: '{}' },
          },
        ],
      }),
    ).generate([], 'fixture', AbortSignal.timeout(500)),
  ).rejects.toThrow('JEROUTER_INVALID_TOOL');
});

it('stores local encryption material separately and rejects tampered ciphertext and credential versions', async () => {
  const directory = await mkdtemp(resolve('.local', 'jerouter-crypto-test-'));
  const first = new RouterSecrets(directory);
  const version = randomUUID();
  const encrypted = await first.encrypt(key, version);
  expect(encrypted).not.toContain(key);
  expect(await first.encrypt(key, version)).not.toBe(encrypted);
  expect(
    (await readFile(resolve(directory, 'ai-secret-private', 'jerouter-encryption.key'))).byteLength,
  ).toBe(32);
  const restarted = new RouterSecrets(directory);
  await expect(restarted.decrypt(encrypted, version)).resolves.toBe(key);
  await expect(restarted.decrypt(encrypted, randomUUID())).rejects.toThrow(
    'JEROUTER_SECRET_STORAGE',
  );
  const edited = Buffer.from(encrypted, 'base64');
  edited[12] = edited[12]! ^ 1;
  await expect(restarted.decrypt(edited.toString('base64'), version)).rejects.toThrow(
    'JEROUTER_SECRET_STORAGE',
  );
});
