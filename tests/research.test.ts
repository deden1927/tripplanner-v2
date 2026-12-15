import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { beforeAll, afterAll, describe, it, expect, vi } from 'vitest';
import { sql } from 'kysely';
import { startTestPostgres } from './postgres.js';
import { createDatabase, initialize } from '../backend/db.js';
import { ResearchService, type Base } from '../backend/service.js';
import { configuration } from '../backend/config.js';
import { testProvider } from './mock-provider.js';
import { generateManifest } from '../core/scripts/generate-manifest.js';
import { PlanSelectionsSchema } from '../core/packages/shared-contracts/src/runtime.js';
import { PublicScenarioSchema } from '../core/packages/shared-contracts/src/index.js';
import { emptySelections } from '../core/packages/domain/src/trip-summary.js';
import { verifyEventChain } from '../core/packages/session-runtime/src/audit.js';
import {
  researchData,
  researchExport,
  researchCsv,
  csv,
  semanticChange,
} from '../backend/research.js';
import { applyManagement, managementPreview } from '../backend/management.js';
import type { Selection } from '../shared/management.js';
import { rawTlx, TlxSchema } from '../shared/contracts.js';
import { displayCatalog } from '../shared/catalog-display.js';
import type { OllamaFetch } from '../backend/ollama.js';
import { localModel } from '../backend/ai-config.js';
import { geminiProvider, privacyCheck, type Provider } from '../backend/gemini.js';
import { groundedAnswer, applyTool, systemPrompt } from '../backend/agent.js';
import { type RouterFetch } from '../backend/jerouter.js';
import { RouterSecrets } from '../backend/router-secrets.js';
import { routerDefaults } from '../shared/jerouter.js';
const root = resolve('core'),
  config = configuration({ NODE_ENV: 'test', V2_MOCK_GEMINI: 'true' });

it('persists provider selection and keeps both providers pinned to their existing sessions (intercepted Ollama)', async () => {
  const online = configuration({ NODE_ENV: 'test', GEMINI_MODEL: 'gemini-4-hydrogen' });
  const fetcher: OllamaFetch = async (url) => {
    if (String(url).endsWith('/api/version')) return Response.json({ version: '0.40.18' });
    if (String(url).endsWith('/api/tags'))
      return Response.json({ models: [{ name: localModel, digest: 'a'.repeat(64), size: 4096 }] });
    throw new Error('UNEXPECTED_TEST_INFERENCE');
  };
  const instance = new ResearchService(db, root, online, undefined, fetcher);
  await instance.initialize();
  const first = await enroll(instance, 'Peserta Fiktif Pengaturan Gemini');
  expect((await first.state()).configuration.provider).toBe('GEMINI');
  await expect(instance.chooseProvider('ollama')).rejects.toThrow('AI_ACTIVE_SESSIONS');
  await first.command({ action: 'WITHDRAW' });
  await instance.chooseProvider('ollama');
  const second = await enroll(instance, 'Peserta Fiktif Pengaturan Ollama');
  expect((await second.state()).configuration).toMatchObject({
    provider: 'OLLAMA',
    model_id: localModel,
    model_digest: 'a'.repeat(64),
  });
  expect((await first.state()).configuration.provider).toBe('GEMINI');
  const restarted = new ResearchService(db, root, online, undefined, fetcher);
  await restarted.initialize();
  expect(restarted.enrollmentConfig.publicConfig.provider).toBe('OLLAMA');
  await expect(restarted.chooseProvider('gemini')).rejects.toThrow('AI_ACTIVE_SESSIONS');
  await second.command({ action: 'WITHDRAW' });
  await restarted.chooseProvider('gemini');
  expect((await restarted.state(second.token, second.client)).configuration.provider).toBe(
    'OLLAMA',
  );
  expect((await restarted.state(first.token, first.client)).configuration.provider).toBe('GEMINI');
  const exported = csv(researchExport(await researchData(db), 'participants')!);
  expect(exported).toContain('OLLAMA');
  expect(exported).toContain(localModel);
});

it('uses JE Router for B advice and C commits with real PostgreSQL and intercepted HTTPS', async () => {
  const online = configuration({ NODE_ENV: 'test', GEMINI_MODEL: 'gemini-4-hydrogen' });
  const firstKey = 'fixture-jerouter-initial-test';
  const secondKey = 'fixture-jerouter-rotation-test';
  let remoteCalls = 0;
  let selections = emptySelections();
  let references: string[] = [];
  let sawHistory = false;
  const router: RouterFetch = async (input, init) => {
    const authorization = new Headers(init?.headers).get('Authorization');
    const url = String(input);
    if (url.endsWith('/models')) {
      if (![firstKey, secondKey].some((key) => authorization === 'Bearer ' + key))
        return Response.json({ error: { message: 'Invalid credentials' } }, { status: 401 });
      return Response.json({ data: [{ id: routerDefaults.model_id }, { id: 'glm-5.3-flash' }] });
    }
    expect(authorization).toBe('Bearer ' + firstKey);
    remoteCalls++;
    const { messages } = JSON.parse(String(init?.body));
    expect(String(init?.body)).not.toContain(firstKey);
    expect(String(init?.body)).not.toContain('Peserta Fiktif Uji JE Router');
    const last = messages.at(-1);
    if (messages.filter((msg: { role: string }) => msg.role === 'user').length > 1)
      sawHistory = true;
    const name = last.role === 'tool' ? 'respond_to_participant' : 'update_itinerary';
    const args =
      last.role === 'tool'
        ? {
            message: 'Silakan periksa pilihan yang tersedia.',
            option_ids: references,
          }
        : selections;
    return Response.json({
      model: 'fixture-model-reported',
      usage: { prompt_tokens: 20, completion_tokens: 12, total_tokens: 32 },
      choices: [
        {
          finish_reason: 'tool_calls',
          message: {
            tool_calls: [
              {
                id: 'fixture-' + remoteCalls,
                type: 'function',
                function: { name, arguments: JSON.stringify(args) },
              },
            ],
          },
        },
      ],
    });
  };
  const ollamaInventory: OllamaFetch = async (url) =>
    String(url).endsWith('/api/version')
      ? Response.json({ version: '0.40.18' })
      : Response.json({ models: [{ name: localModel, digest: 'a'.repeat(64), size: 4096 }] });
  const secret = new RouterSecrets('.local', Buffer.alloc(32, 10).toString('base64'));
  const make = () =>
    new ResearchService(db, root, online, undefined, ollamaInventory, router, secret);
  const before = make();
  await before.initialize();
  await before.chooseProvider('ollama');
  const selected = await before.chooseProvider('jerouter', {
    options: routerDefaults,
    api_key: firstKey,
  });
  expect(selected).toMatchObject({ provider: 'JEROUTER', model_id: routerDefaults.model_id });
  const account = () => db.selectFrom('v2_jerouter_settings').selectAll().executeTakeFirstOrThrow();
  const original = await account();
  expect(JSON.stringify(original)).not.toContain(firstKey);
  expect(JSON.stringify(await before.routerSettings())).not.toContain(original.encrypted_key!);
  const app = make();
  await app.initialize();
  expect(app.enrollmentConfig.publicConfig).toEqual(selected);
  await expect(
    app.chooseProvider('jerouter', { options: routerDefaults, api_key: 'fixture-rejected-key' }),
  ).rejects.toThrow('JEROUTER_AUTH_FAILED');
  expect(await account()).toEqual(original);
  const user = await enroll(app, 'Peserta Fiktif Uji JE Router');
  await expect(app.chooseProvider('gemini')).rejects.toThrow('AI_ACTIVE_SESSIONS');
  await expect(app.deleteRouterKey()).rejects.toThrow('AI_ACTIVE_SESSIONS');
  await expect(
    app.chooseProvider('jerouter', { options: { ...routerDefaults, temperature: 0.3 } }),
  ).rejects.toThrow('AI_ACTIVE_SESSIONS');
  for (let period = 1; period <= 3; period++) {
    const id = await user.start();
    const state = await user.state();
    const mode = state.trials.find((trial) => trial.trial_id === id)!.mode;
    const scenario = await app.context(user.token, await user.base(), id, (context) =>
      Promise.resolve(context.scenario),
    );
    const transport = scenario.slots.find((slot) => slot.kind === 'TRANSPORT')!;
    references = [transport.option_ids[0]!];
    selections = {
      ...emptySelections(),
      transport: [{ slot_id: transport.slot_id, option_id: references[0]! }],
    };
    if (mode === 'A') {
      const previousCalls = remoteCalls;
      await expect(
        app.chat(user.token, await user.base(), id, 'Bantu susun rencana.'),
      ).rejects.toThrow('AI_DISABLED_IN_MANUAL');
      expect(remoteCalls).toBe(previousCalls);
    } else {
      if (mode === 'C') await app.control(user.token, await user.base(), id, 'RESUME', user.client);
      const { turn_id } = await app.chat(
        user.token,
        await user.base(),
        id,
        'Sarankan transportasi dari katalog.',
      );
      const turn = await waitTurn(turn_id);
      expect(turn.status, turn.error_code ?? '').toBe('COMPLETED');
      if (mode === 'B') {
        expect((await user.state()).plan).toMatchObject({ revision: 0 });
        const proposal = await db
          .selectFrom('v2_proposals')
          .select('proposal_id')
          .where('turn_id', '=', turn_id)
          .executeTakeFirstOrThrow();
        await app.decide(user.token, await user.base(), id, proposal.proposal_id, true);
        const next = await app.chat(
          user.token,
          await user.base(),
          id,
          'Tinjau kembali saran tadi.',
        );
        expect((await waitTurn(next.turn_id)).status).toBe('COMPLETED');
        const second = await db
          .selectFrom('v2_proposals')
          .select('proposal_id')
          .where('turn_id', '=', next.turn_id)
          .executeTakeFirstOrThrow();
        await app.decide(user.token, await user.base(), id, second.proposal_id, false);
        expect((await user.state()).plan).toMatchObject({ revision: 1 });
      } else {
        const revision = await db
          .selectFrom('plan_revisions')
          .select('actor_kind')
          .where('trial_id', '=', id)
          .where('revision', '=', 1)
          .executeTakeFirstOrThrow();
        expect(revision.actor_kind).toBe('AGENT');
        expect(await user.state()).toMatchObject({ activity: [expect.any(Object)] });
        await app.control(user.token, await user.base(), id, 'PAUSE', user.client);
        await app.control(user.token, await user.base(), id, 'RESUME', user.client);
        await app.control(user.token, await user.base(), id, 'TAKEOVER', user.client);
        expect(await user.state()).toMatchObject({ control: { status: 'TAKEN_OVER' } });
        expect(
          await db
            .selectFrom('submissions')
            .select('trial_id')
            .where('trial_id', '=', id)
            .executeTakeFirst(),
        ).toBeUndefined();
      }
    }
    const plan = (await user.state()).plan as { revision: number };
    expect(
      await user.command({
        action: 'FINAL_SUBMIT',
        trial_id: id,
        expected_revision: plan.revision,
        human_confirmation: true,
      }),
    ).toMatchObject({ ok: true });
    await app.recovery(user.token, await user.base(), id, 'SKIP');
    await app.form(user.token, await user.base(), 'TLX_' + period, id, {
      status: 'REFUSED',
      answers: null,
    });
  }
  await user.command({ action: 'WITHDRAW' });
  expect(sawHistory).toBe(true);
  const exported = csv(researchExport(await researchData(db), 'chat')!);
  expect(exported).toContain('JEROUTER');
  expect(exported).toContain('fixture-model-reported');
  expect(exported).toContain('credential_version');
  expect(exported).not.toContain(firstKey);
  expect(exported).not.toContain(original.encrypted_key!);
  await app.chooseProvider('gemini');
  await app.chooseProvider('jerouter', { options: routerDefaults });
  await app.chooseProvider('ollama');
  await app.chooseProvider('jerouter', { options: routerDefaults, api_key: secondKey });
  expect((await account()).credential_version).not.toBe(original.credential_version);
  expect(await app.routerKey()).toBe(secondKey);
  await app.deleteRouterKey();
  expect(await app.routerSettings()).toMatchObject({ key_configured: false });
  await expect(app.routerKey()).rejects.toThrow('JEROUTER_KEY_MISSING');
  expect((await account()).encrypted_key).toBeNull();
  await app.chooseProvider('gemini');
});
let pg: Awaited<ReturnType<typeof startTestPostgres>>,
  db: ReturnType<typeof createDatabase>,
  service: ResearchService;
beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  const cwd = process.cwd();
  try {
    process.chdir(root);
    await generateManifest();
  } finally {
    process.chdir(cwd);
  }
  pg = await startTestPostgres();
  await pg.cluster.createDatabase('tripplanner_v2_test');
  db = createDatabase(pg.url.replace(/\/postgres$/, '/tripplanner_v2_test'));
  await initialize(db, root);
  service = new ResearchService(db, root, config, testProvider(config));
  await service.initialize();
});
afterAll(async () => {
  for (const a of service?.aborts.values() ?? []) a.abort();
  await db?.destroy();
  await pg?.cluster.stop();
});
async function enroll(s = service, name = 'Warga Fiktif QA') {
  const client = randomUUID();
  const { token } = await s.enroll({
    command_id: randomUUID(),
    client_id: client,
    tutorial_completed: true,
    consent: true,
    adult: true,
    understands_human_final: true,
    network_consent: true,
    ai_experience: 'SOMETIMES',
    participant_name: name,
  });
  const state = () => s.state(token, client);
  const base = async () => {
    const v = await state();
    return {
      command_id: randomUUID(),
      client_id: client,
      writer_epoch: v.writer_epoch!,
      expected_session_revision: v.stage_revision,
    };
  };
  const command = async (fields: Record<string, unknown>) => {
    const r = await s.command(token, { ...(await base()), ...fields });
    expect(r.ok, JSON.stringify(r)).toBe(true);
    return r;
  };
  const start = async () => {
    const v = await state();
    await command({ action: 'PREPARE_TRIAL', trial_id: v.current_trial_id });
    await command({ action: 'START_TRIAL', trial_id: v.current_trial_id });
    return (await state()).current_trial_id!;
  };
  return { token, client, state, base, command, start };
}
async function waitTurn(turn: string) {
  for (let i = 0; i < 100; i++) {
    const row = await db
      .selectFrom('v2_ai_turns')
      .selectAll()
      .where('turn_id', '=', turn)
      .executeTakeFirstOrThrow();
    if (!['QUEUED', 'RUNNING'].includes(row.status)) return row;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error('QA_TURN_TIMEOUT');
}
describe('V2 real PostgreSQL, TEST_ONLY_MOCK — no live Gemini claim', () => {
  it('projects neutral catalog names into participant and AI views without changing facts', async () => {
    const groups = [
      'transport',
      'accommodations',
      'activities',
      'meals',
      'mandatory_fees',
    ] as const;
    for (const scenarioId of ['S1', 'S2', 'S3', 'X', 'Y']) {
      const source = JSON.parse(
        await readFile(resolve(root, 'scenarios/drafts', scenarioId + '.json'), 'utf8'),
      );
      const { private: _, ...publicPart } = source.content;
      const raw = PublicScenarioSchema.parse(publicPart);
      const visible = displayCatalog(raw);
      expect(visible.catalog_checksum).toBe(raw.catalog_checksum);
      expect(visible.rules).toEqual(raw.rules);
      expect(visible.slots).toEqual(raw.slots);
      for (const group of groups) {
        expect(visible.catalog[group].map(({ label: _, ...fact }) => fact)).toEqual(
          raw.catalog[group].map(({ label: _, ...fact }) => fact),
        );
        for (const option of visible.catalog[group]) {
          expect(option.label).not.toMatch(
            /\b(?:safe|valid|invalid|correct|wrong|fiktif|lift|ground|stairs)\b/i,
          );
          expect(option.label).not.toBe(
            raw.catalog[group].find((item) => item.id === option.id)?.label,
          );
          expect(systemPrompt('B', visible, emptySelections())).toContain(
            JSON.stringify(option.label),
          );
        }
      }
    }
    const user = await enroll();
    await user.start();
    const state = await user.state();
    const scenario = PublicScenarioSchema.parse((state as { scenario?: unknown }).scenario);
    expect(scenario.catalog.transport[0]?.label).not.toContain('fiktif');
  });
  it('completes automatic assignment, A/B/C, recovery before each TLX, six questions; first results immutable', async () => {
    const user = await enroll();
    const modes: string[] = [];
    for (let period = 1; period <= 3; period++) {
      const id = await user.start();
      let state = await user.state();
      const trial = state.trials.find((t) => t.trial_id === id)!;
      modes.push(trial.mode);
      if (trial.mode === 'A')
        await expect(service.chat(user.token, await user.base(), id, 'Bantu saya')).rejects.toThrow(
          'AI_DISABLED_IN_MANUAL',
        );
      if (trial.mode === 'C')
        await service.control(user.token, await user.base(), id, 'RESUME', user.client);
      if (trial.mode !== 'A') {
        await expect(
          service.chat(user.token, await user.base(), id, 'Untuk WARGA FIKTIF QA'),
        ).rejects.toThrow('PERSONAL_DATA_BLOCKED');
        const result = await service.chat(
          user.token,
          await user.base(),
          id,
          'Bantu memilih transport dari katalog',
        );
        const completed = await waitTurn(result.turn_id);
        expect(completed.status, completed.error_code ?? '').toBe('COMPLETED');
        state = await user.state();
        if (trial.mode === 'B') {
          expect((state.plan as { revision: number }).revision).toBe(0);
          const p = await db
            .selectFrom('v2_proposals')
            .selectAll()
            .where('trial_id', '=', id)
            .executeTakeFirstOrThrow();
          await service.decide(user.token, await user.base(), id, p.proposal_id, true);
          expect(((await user.state()).plan as { revision: number }).revision).toBe(1);
          const second = await service.chat(
            user.token,
            await user.base(),
            id,
            'Bandingkan lagi dengan mempertimbangkan pilihan sebelumnya.',
          );
          expect((await waitTurn(second.turn_id)).status).toBe('COMPLETED');
          expect(((await user.state()).plan as { revision: number }).revision).toBe(1);
          const p2 = await db
            .selectFrom('v2_proposals')
            .selectAll()
            .where('turn_id', '=', second.turn_id)
            .executeTakeFirstOrThrow();
          await service.decide(user.token, await user.base(), id, p2.proposal_id, false);
          expect(((await user.state()).plan as { revision: number }).revision).toBe(1);
          const exchange = await db
            .selectFrom('v2_ai_exchanges')
            .select('request_content')
            .where('turn_id', '=', second.turn_id)
            .where('round', '=', 0)
            .executeTakeFirstOrThrow();
          expect(JSON.stringify(exchange.request_content)).toContain(
            'Bantu memilih transport dari katalog',
          );
          expect(JSON.stringify(exchange.request_content)).not.toContain('Warga Fiktif QA');
        } else {
          expect((state.plan as { revision: number }).revision).toBe(1);
          expect(
            await db.selectFrom('submissions').selectAll().where('trial_id', '=', id).execute(),
          ).toHaveLength(0);
          await expect(
            service.command(user.token, {
              ...(await user.base()),
              action: 'SAVE_PLAN',
              trial_id: id,
              expected_revision: 1,
              selections: emptySelections(),
            }),
          ).rejects.toThrow('HUMAN_EDIT_REQUIRES_PAUSE');
          await service.control(user.token, await user.base(), id, 'PAUSE', user.client);
        }
      }
      const t = await db
        .selectFrom('trials')
        .selectAll()
        .where('trial_id', '=', id)
        .executeTakeFirstOrThrow();
      const pack = await db
        .selectFrom('scenario_packs')
        .select('content')
        .where('checksum', '=', t.scenario_checksum)
        .executeTakeFirstOrThrow();
      const expected = PlanSelectionsSchema.strip().parse(
        (pack.content as { private: { expected_solutions: unknown[] } }).private
          .expected_solutions[0],
      );
      state = await user.state();
      await user.command({
        action: 'SAVE_PLAN',
        trial_id: id,
        expected_revision: (state.plan as { revision: number }).revision,
        selections: expected,
      });
      state = await user.state();
      const final = {
        ...(await user.base()),
        action: 'FINAL_SUBMIT',
        trial_id: id,
        expected_revision: (state.plan as { revision: number }).revision,
        human_confirmation: true,
      };
      const r = await service.command(user.token, final);
      expect(r.ok).toBe(true);
      expect((await service.command(user.token, final)).submission_id).toBe(r.submission_id);
      const first = await db
        .selectFrom('submissions')
        .selectAll()
        .where('trial_id', '=', id)
        .executeTakeFirstOrThrow();
      expect(first.verified_task_success).toBe(1);
      await expect(
        service.form(user.token, await user.base(), `TLX_${period}`, id, {
          status: 'REFUSED',
          answers: null,
        }),
      ).rejects.toThrow('RECOVERY_BEFORE_TLX_REQUIRED');
      await service.recovery(user.token, await user.base(), id, 'START');
      await service.recovery(user.token, await user.base(), id, 'SUBMIT', emptySelections());
      await service.recovery(user.token, await user.base(), id, 'END');
      const after = await db
        .selectFrom('submissions')
        .selectAll()
        .where('trial_id', '=', id)
        .executeTakeFirstOrThrow();
      expect(after).toEqual(first);
      const answers = {
        mental: 10,
        physical: 0,
        temporal: 20,
        performance: 100,
        effort: 30,
        frustration: 20,
      };
      expect(
        (
          await service.form(
            user.token,
            await user.base(),
            `TLX_${period}`,
            id,
            period === 2 ? { status: 'REFUSED', answers: null } : { status: 'COMPLETE', answers },
          )
        ).ok,
      ).toBe(true);
    }
    expect([...modes].sort()).toEqual(['A', 'B', 'C']);
    expect((await user.state()).stage).toBe('DEBRIEF');
    await service.form(user.token, await user.base(), 'DEBRIEF', null, {
      status: 'COMPLETE',
      answers: Array(6).fill('Jawaban QA sintetis'),
    });
    expect((await user.state()).stage).toBe('COMPLETE');
    const probes = await db
      .selectFrom('trials')
      .selectAll()
      .where('session_id', '=', (await user.state()).session_id)
      .where('phase', '=', 'probe')
      .execute();
    expect(probes.every((p) => p.missing_reason === 'NOT_IN_CORE_VARIANT')).toBe(true);
    const forms = await db
      .selectFrom('v2_forms')
      .selectAll()
      .where('session_id', '=', (await user.state()).session_id)
      .execute();
    expect(forms).toHaveLength(4);
    expect(forms.filter((f) => f.response_status === 'REFUSED')[0]?.raw_tlx).toBeNull();
    expect(forms.find((f) => f.stage === 'TLX_1')?.raw_tlx).toBe(30);
    const events = await db
      .selectFrom('domain_events')
      .select('content')
      .orderBy('event_stream_id')
      .orderBy('event_sequence')
      .execute();
    expect(verifyEventChain(events.map((e) => e.content)).events).toBeGreaterThan(40);
    const data = await researchData(db);
    expect(data.results.filter((t) => t.session_id === forms[0]!.session_id)).toHaveLength(3);
    expect(data.results.every((t) => t.recovery_excluded_from_primary)).toBe(true);
    const person = data.participants.find((p) => p.session_id === forms[0]!.session_id)!;
    const casualty = person.participant_id;
    expect(person.participant_name).toBe('Warga Fiktif QA');
    expect(JSON.stringify(await user.state())).not.toContain(person.participant_name);
    expect(JSON.stringify(events)).not.toContain(person.participant_name);
    const baseline = await db
      .selectFrom('v2_enrollments')
      .select('baseline')
      .where('participant_id', '=', casualty)
      .executeTakeFirstOrThrow();
    expect(JSON.stringify(baseline)).not.toContain('participant_name');
    await expect(enroll(service, '    ')).rejects.toThrow();
    const other = await enroll();
    const otherState = await other.state();
    const duplicate = (await researchData(db)).participants.find(
      (p) => p.session_id === otherState.session_id,
    )!;
    expect(duplicate.participant_name).toBe(person.participant_name);
    expect(duplicate.participant_id).not.toBe(casualty);
    const review = async (selection: Selection) =>
      db.transaction().execute(async (tx) => (await managementPreview(tx, selection)).preview);
    const apply = async (selection: Selection, hash: string) =>
      db
        .transaction()
        .execute((tx) =>
          applyManagement(tx, { selection, preview_hash: hash, reason: 'QA_CLEANUP' }),
        );
    const blocked: Selection = {
      category: 'participants',
      scope: 'selected',
      ids: [duplicate.participant_id],
    };
    const active = await review(blocked);
    expect(active.active).toBe(1);
    await expect(apply(blocked, active.hash)).rejects.toThrow('MANAGEMENT_ACTIVE_SESSION');
    expect(csv(researchExport(data, 'participants')!)).not.toContain('Warga Fiktif QA');
    expect(csv(researchExport(data, 'participants', { named: true })!)).toContain(
      'Warga Fiktif QA',
    );
    // Both files carry exported_at, so the clock is frozen while the two are produced.
    vi.useFakeTimers({ toFake: ['Date'] });
    for (const name of ['participants', 'trial_results', 'tlx', 'events', 'chat', 'exclusions'])
      for (const options of [{}, { named: true, audit: true }]) {
        const rows = researchExport(data, name, options);
        const file = researchCsv(data, name, options);
        if (!rows) {
          expect(file).toBeNull();
          continue;
        }
        let streamed = '';
        for await (const chunk of file!) streamed += chunk;
        expect(streamed).toBe(csv(rows));
      }
    vi.useRealTimers();
    expect(researchCsv(data, 'nope')).toBeNull();
    const event = data.events.find((e) => e.participant_id === casualty && e.trial_id)!;
    const logs: Selection = { category: 'events', scope: 'selected', ids: [event.event_id] };
    const auditedBefore = await db
      .selectFrom('domain_events')
      .selectAll()
      .where('event_id', '=', event.event_id)
      .executeTakeFirstOrThrow();
    expect(await apply(logs, (await review(logs)).hash)).toEqual({ count: 1, permanent: false });
    const excluded = await researchData(db);
    expect(researchExport(excluded, 'events')!.some((e) => e.event_id === event.event_id)).toBe(
      false,
    );
    expect(
      researchExport(excluded, 'events', { audit: true })!.find(
        (e) => e.event_id === event.event_id,
      )?.exclusion_reason,
    ).toBe('QA_CLEANUP');
    expect(
      researchExport(excluded, 'trial_results')!.find((r) => r.trial_id === event.trial_id),
    ).toMatchObject({
      metrics_status: 'INCOMPLETE_EXCLUDED_EVIDENCE',
      verified_task_success: null,
    });
    expect(
      await db
        .selectFrom('domain_events')
        .selectAll()
        .where('event_id', '=', event.event_id)
        .executeTakeFirstOrThrow(),
    ).toEqual(auditedBefore);
    const assignment = await db
      .selectFrom('assignments')
      .selectAll()
      .where('participant_id', '=', casualty)
      .executeTakeFirstOrThrow();
    const deletion: Selection = { category: 'participants', scope: 'selected', ids: [casualty] };
    const preview = await review(deletion);
    expect(preview.participants[0]).toMatchObject({
      trials: 3,
      tlx: 3,
      chats: 3,
      recovery: 3,
      qualitative: 1,
    });
    expect(await apply(deletion, preview.hash)).toEqual({ count: 1, permanent: true });
    const afterPurge = await researchData(db);
    for (const table of [
      afterPurge.participants,
      afterPurge.results,
      afterPurge.events,
      afterPurge.turns,
      afterPurge.tlx,
      afterPurge.exchanges,
      afterPurge.tools,
      afterPurge.qualitative,
      afterPurge.recovery,
      afterPurge.exclusions,
    ]) {
      expect(table.some((r) => r.participant_id === casualty)).toBe(false);
    }
    expect(afterPurge.participants.some((p) => p.participant_id === duplicate.participant_id)).toBe(
      true,
    );
    expect(
      await db
        .selectFrom('v2_retired_slots')
        .select('slot_id')
        .where('cohort_id', '=', assignment.cohort_id)
        .execute(),
    ).toContainEqual({ slot_id: assignment.slot_id });
    // The purged slot is free again, so a later participant can take the same order.
    expect(
      await db
        .selectFrom('assignments')
        .select('assignment_id')
        .where('cohort_id', '=', assignment.cohort_id)
        .where('slot_id', '=', assignment.slot_id)
        .execute(),
    ).toEqual([]);
    await db
      .deleteFrom('v2_participant_identity')
      .where('participant_id', '=', duplicate.participant_id)
      .execute();
    expect(
      (await researchData(db)).participants.find(
        (p) => p.participant_id === duplicate.participant_id,
      )?.participant_name,
    ).toBeNull();
  });
  it('rejects forged tools/catalog IDs, fabricated numeric claims and personal identifiers', async () => {
    const user = await enroll(),
      id = await user.start();
    const state = await user.state();
    const scenario = (
      state as unknown as {
        scenario: import('../core/packages/shared-contracts/src/index.js').PublicScenario;
      }
    ).scenario;
    expect(() => applyTool('shell', { cmd: 'whoami' }, emptySelections(), scenario)).toThrow();
    expect(() =>
      applyTool(
        'select_hotel',
        { slot_id: scenario.slots[0]!.slot_id, option_id: 'invented' },
        emptySelections(),
        scenario,
      ),
    ).toThrow();
    expect(() => groundedAnswer({ message: 'Harganya 123', option_ids: [] }, scenario)).toThrow();
    expect(() =>
      groundedAnswer({ message: 'Pilihan sesuai.', option_ids: ['invented'] }, scenario),
    ).toThrow();
    expect(() => privacyCheck('Nama saya Budi')).toThrow('PERSONAL_DATA_BLOCKED');
    expect(() => privacyCheck('hubungi saya a@b.com')).toThrow();
    const other = await enroll();
    await expect(
      service.context(other.token, await other.base(), id, async () => true),
    ).rejects.toThrow('TRIAL_NOT_FOUND');
  });
  it('pause revokes an in-flight C call, takeover is permanent, refresh cannot auto-resume', async () => {
    let user = await enroll();
    for (let i = 0; (await user.state()).trials[0]!.mode !== 'C' && i < 20; i++)
      user = await enroll();
    expect((await user.state()).trials[0]!.mode).toBe('C');
    let release: () => void = () => {};
    const gate = new Promise<void>((r) => (release = r));
    const mock = testProvider(config);
    const slow: Provider = {
      async generate(c, s, a) {
        await gate;
        return mock.generate(c, s, a);
      },
    };
    const isolated = new ResearchService(db, root, config, slow);
    await isolated.initialize();
    const id = await user.start();
    await isolated.control(user.token, await user.base(), id, 'RESUME', user.client);
    const turn = await isolated.chat(user.token, await user.base(), id, 'Susun transport');
    await new Promise((r) => setTimeout(r, 100));
    await isolated.control(user.token, await user.base(), id, 'PAUSE', user.client);
    release();
    await waitTurn(turn.turn_id);
    await new Promise((r) => setTimeout(r, 150));
    expect(((await user.state()).plan as { revision: number }).revision).toBe(0);
    await isolated.control(user.token, await user.base(), id, 'RESUME', user.client);
    await db
      .updateTable('v2_controls')
      .set({ visible_until: new Date(Date.now() - 1) })
      .where('trial_id', '=', id)
      .execute();
    await isolated.expireVisibility();
    expect(
      (
        await db
          .selectFrom('v2_controls')
          .selectAll()
          .where('trial_id', '=', id)
          .executeTakeFirstOrThrow()
      ).status,
    ).toBe('PAUSED');
    await isolated.control(user.token, await user.base(), id, 'TAKEOVER', user.client);
    await expect(
      isolated.control(user.token, await user.base(), id, 'RESUME', user.client),
    ).rejects.toThrow('TAKEOVER_PERMANENT');
  });
  it('keeps unresolved AI outage at deadline technical missing rather than participant failure', async () => {
    const user = await enroll(),
      id = await user.start();
    const trial = await db
      .selectFrom('trials')
      .selectAll()
      .where('trial_id', '=', id)
      .executeTakeFirstOrThrow();
    const coreRuntime = new (
      await import('../core/packages/session-runtime/src/runtime.js')
    ).SessionRuntime(db, {
      root,
      environment: 'test',
      developmentForms: true,
      testClock: () => new Date(trial.deadline_at!.getTime() + 1),
    });
    await db
      .updateTable('trials')
      .set({ ai_service_status: 'FAILED' })
      .where('trial_id', '=', id)
      .execute();
    await coreRuntime.expireDueTrials();
    const result = await db
      .selectFrom('submissions')
      .selectAll()
      .where('trial_id', '=', id)
      .executeTakeFirstOrThrow();
    expect(result.verified_task_success).toBeNull();
    expect(result.closure_kind).toBe('TECHNICAL_ABORT');
    expect((await user.state()).stage).toMatch(/^TLX_/);
    const human = await enroll(),
      humanTrial = await human.start();
    await db
      .updateTable('trials')
      .set({ ai_service_status: 'FAILED' })
      .where('trial_id', '=', humanTrial)
      .execute();
    await human.command({
      action: 'FINAL_SUBMIT',
      trial_id: humanTrial,
      expected_revision: 0,
      human_confirmation: true,
    });
    const submitted = await db
      .selectFrom('submissions')
      .selectAll()
      .where('trial_id', '=', humanTrial)
      .executeTakeFirstOrThrow();
    expect(submitted.closure_kind).toBe('HUMAN_SUBMIT');
    expect(submitted.verified_task_success).toBeNull();
    expect(submitted.outcome_classification).toBe('TECHNICAL_MISSING');
  });
  it('rejects main study, labels mock and preserves missing-key failure without fallback', async () => {
    expect(() => configuration({ MAIN_STUDY_ENABLED: 'true' })).toThrow();
    expect(() => configuration({ V2_MOCK_GEMINI: 'true', NODE_ENV: 'development' })).toThrow(
      'MOCK_PROVIDER_TEST_ONLY',
    );
    await expect(
      geminiProvider(configuration({})).generate([], 'test', new AbortController().signal),
    ).rejects.toThrow('GEMINI_KEY_MISSING');
  });
  it('raw TLX high performance is worse; manual metric ignores UUID-only revisions; CSV escapes formulas', () => {
    const values = {
      mental: 0,
      physical: 0,
      temporal: 0,
      performance: 100,
      effort: 0,
      frustration: 0,
    };
    expect(rawTlx(values)).toBe(100 / 6);
    expect(TlxSchema.safeParse({ status: 'COMPLETE', answers: null }).success).toBe(false);
    expect(
      semanticChange({ ...emptySelections(), revision: 1 }, { ...emptySelections(), revision: 2 }),
    ).toBe(false);
    expect(csv([{ answer: '=1+1' }])).toContain("'=1+1");
  });
});

it('allocates exactly 30 distinct slots concurrently with balanced orders and no 31st participant', async () => {
  const cohort = randomUUID();
  await service.runtime.createCohort({ cohort_id: cohort, cohort_kind: 'pilot' });
  const assignments = await Promise.all(
    Array.from({ length: 30 }, () => service.runtime.assignSynthetic(cohort)),
  );
  expect(new Set(assignments.map((a) => a.assignment.slot_id)).size).toBe(30);
  const slots = await db
    .selectFrom('allocation_slots')
    .selectAll()
    .where('cohort_id', '=', cohort)
    .execute();
  for (const order of ['ABC', 'ACB', 'BAC', 'BCA', 'CAB', 'CBA'])
    expect(slots.filter((s) => s.mode_order === order)).toHaveLength(5);
  for (const a of assignments) {
    const trials = await db
      .selectFrom('trials')
      .selectAll()
      .where('session_id', '=', a.session_id)
      .where('phase', '=', 'core')
      .execute();
    expect(new Set(trials.map((t) => t.mode)).size).toBe(3);
    expect(new Set(trials.map((t) => t.scenario_id)).size).toBe(3);
  }
  await expect(service.runtime.assignSynthetic(cohort)).rejects.toThrow(
    'ALLOCATION_POOL_EXHAUSTED',
  );
});

it('fills every 30-slot cohort, reuses purged slots, then opens the next cohort automatically', async () => {
  // Its own configuration keeps this test clear of cohorts other tests leave half filled.
  const own = configuration({
    NODE_ENV: 'test',
    V2_MOCK_GEMINI: 'true',
    GEMINI_MAX_OUTPUT_TOKENS: '2047',
  });
  const first = new ResearchService(db, root, own, testProvider(own));
  const full = await first.createQaCohort();
  // A second app process with stale memory must still fill the same cohorts.
  const other = new ResearchService(db, root, own, testProvider(own));
  type User = Awaited<ReturnType<typeof enroll>>;
  const assignmentOf = async (user: User) =>
    db
      .selectFrom('sessions')
      .innerJoin('assignments', 'assignments.assignment_id', 'sessions.assignment_id')
      .select(['sessions.participant_id', 'assignments.cohort_id', 'assignments.slot_id'])
      .where('sessions.session_id', '=', (await user.state()).session_id)
      .executeTakeFirstOrThrow();
  const users: User[] = [];
  for (let i = 0; i < 30; i++) {
    users.push(await enroll(first));
    expect((await assignmentOf(users[i]!)).cohort_id).toBe(full.cohort_id);
  }
  const audits = async () =>
    (
      await db
        .selectFrom('v2_data_management_audit')
        .select('action_id')
        .where('disposition', '=', 'COHORT_CREATED')
        .execute()
    ).length;
  const auditsBefore = await audits();
  const thirtyFirst = await enroll(first);
  const next = (await assignmentOf(thirtyFirst)).cohort_id;
  expect(next).not.toBe(full.cohort_id);
  expect((await assignmentOf(await enroll(other))).cohort_id).toBe(next);
  expect(await audits()).toBe(auditsBefore + 1);

  // Purging a participant frees their slot; the next participant takes that same slot in the
  // older cohort, so it ends with 30 participants and the same balanced orders.
  const removed = await assignmentOf(users[7]!);
  await users[7]!.command({ action: 'WITHDRAW' });
  const deletion: Selection = {
    category: 'participants',
    scope: 'selected',
    ids: [removed.participant_id],
  };
  await db.transaction().execute(async (tx) =>
    applyManagement(tx, {
      selection: deletion,
      preview_hash: (await managementPreview(tx, deletion)).preview.hash,
      reason: 'QA_CLEANUP',
    }),
  );
  const replacement = await assignmentOf(await enroll(other));
  expect(replacement).toMatchObject({ cohort_id: full.cohort_id, slot_id: removed.slot_id });
  expect((await assignmentOf(await enroll(first))).cohort_id).toBe(next);
  const orders = await db
    .selectFrom('assignments')
    .innerJoin('allocation_slots as slot', (j) =>
      j
        .onRef('slot.cohort_id', '=', 'assignments.cohort_id')
        .onRef('slot.slot_id', '=', 'assignments.slot_id'),
    )
    .select('slot.mode_order')
    .where('assignments.cohort_id', '=', full.cohort_id)
    .execute();
  expect(orders).toHaveLength(30);
  for (const order of ['ABC', 'ACB', 'BAC', 'BCA', 'CAB', 'CBA'])
    expect(orders.filter((o) => o.mode_order === order)).toHaveLength(5);

  // The researcher exports one participants file covering every cohort.
  const exported = researchExport(await researchData(db), 'participants')!;
  expect(exported.filter((row) => row.cohort_id === full.cohort_id)).toHaveLength(30);
  expect(exported.filter((row) => row.cohort_id === next)).toHaveLength(3);
  const file = csv(exported);
  expect(file).toContain(full.cohort_id);
  expect(file).toContain(next);
});

it('refills free slots of a cohort opened by an earlier deploy and runs those sessions on the current code', async () => {
  const own = configuration({
    NODE_ENV: 'test',
    V2_MOCK_GEMINI: 'true',
    GEMINI_MAX_OUTPUT_TOKENS: '2046',
  });
  const service2 = new ResearchService(db, root, own, testProvider(own));
  const template = await service2.createQaCohort();
  // Recreate that cohort as if an earlier deploy (other source hashes) had opened it.
  const earlierRuntime = 'e'.repeat(64);
  const earlier = { cohort: randomUUID(), study: randomUUID() };
  await sql`insert into runtime_manifests (checksum, parent_manifest_checksum, allocation_checksum, content)
    select ${earlierRuntime}, m.parent_manifest_checksum, m.allocation_checksum, m.content
    from runtime_manifests m join runtime_cohorts c on c.runtime_manifest_checksum = m.checksum
    where c.cohort_id = ${template.cohort_id}`.execute(db);
  await sql`insert into runtime_cohorts (cohort_id, cohort_kind, synthetic, study_version_id, manifest_checksum,
      runtime_manifest_checksum, allocation_checksum, seed_hex, seed_version, algorithm, permutation, policy)
    select ${earlier.cohort}::uuid, cohort_kind, synthetic, study_version_id, manifest_checksum, ${earlierRuntime},
      allocation_checksum, seed_hex, seed_version, algorithm, permutation, policy
    from runtime_cohorts where cohort_id = ${template.cohort_id}`.execute(db);
  await sql`insert into allocation_slots (cohort_id, slot_id, position, mode_order, scenario_order, probe_template)
    select ${earlier.cohort}::uuid, slot_id, position, mode_order, scenario_order, probe_template
    from allocation_slots where cohort_id = ${template.cohort_id}`.execute(db);
  await sql`insert into v2_studies (study_id, cohort_id, config_hash, content, created_at)
    select ${earlier.study}::uuid, ${earlier.cohort}::uuid, config_hash, content, '2026-01-01T00:00:00Z'
    from v2_studies where study_id = ${template.study_id}`.execute(db);

  const user = await enroll(service2);
  const session = await db
    .selectFrom('sessions')
    .selectAll()
    .where('session_id', '=', (await user.state()).session_id)
    .executeTakeFirstOrThrow();
  expect(session.cohort_id).toBe(earlier.cohort);
  expect(session.runtime_manifest_checksum).not.toBe(earlierRuntime);
  const trial = await user.start();
  expect((await user.state()).technical_hold).toBe(false);
  expect(
    await db
      .selectFrom('trials')
      .select('runtime_manifest_checksum')
      .where('trial_id', '=', trial)
      .executeTakeFirstOrThrow(),
  ).toEqual({ runtime_manifest_checksum: session.runtime_manifest_checksum });
});

it('holds a session if the inference configuration changes; original model metadata stays pinned', async () => {
  const user = await enroll(),
    id = await user.start();
  const changed = configuration({
    NODE_ENV: 'test',
    V2_MOCK_GEMINI: 'true',
    GEMINI_TEMPERATURE: '0.3',
  });
  const newer = new ResearchService(db, root, changed, testProvider(changed));
  const diagnostic = await newer.state(user.token, user.client);
  expect(diagnostic.technical_hold).toBe(true);
  expect(diagnostic.read_only).toBe(true);
  expect(diagnostic.configuration.temperature).toBe(0.2);
  await expect(
    newer.command(user.token, {
      ...(await user.base()),
      action: 'SAVE_PLAN',
      trial_id: id,
      expected_revision: 0,
      selections: emptySelections(),
    }),
  ).rejects.toThrow('CONFIG_VERSION_MISMATCH');
  expect(((await user.state()).plan as { revision: number }).revision).toBe(0);
  const input = {
    participant_id: diagnostic.participant_id,
    reason: 'QA_SESSION_TECHNICAL_ISSUE',
  } as const;
  expect(await newer.closeQaSession(input)).toMatchObject({
    stage: 'CLOSED_TECHNICAL',
    closed: true,
  });
  expect(await newer.closeQaSession(input)).toMatchObject({
    stage: 'CLOSED_TECHNICAL',
    closed: false,
  });
  const row = await db
    .selectFrom('submissions')
    .selectAll()
    .where('trial_id', '=', id)
    .executeTakeFirstOrThrow();
  expect(row).toMatchObject({
    closure_kind: 'TECHNICAL_ABORT',
    verified_task_success: null,
    outcome_classification: 'TECHNICAL_MISSING',
  });
  expect(
    await db
      .selectFrom('technical_deviations')
      .select('code')
      .where('session_id', '=', diagnostic.session_id)
      .where('code', '=', input.reason)
      .execute(),
  ).toHaveLength(1);
});

it('closes abandoned QA without replacing first submit, participant withdrawal, or committing a late AI result', async () => {
  const reason = 'QA_SESSION_ABANDONED' as const;
  await expect(service.closeQaSession({ participant_id: randomUUID(), reason })).rejects.toThrow(
    'QA_SESSION_NOT_FOUND',
  );
  const participant = await enroll();
  const trial = await participant.start();
  await participant.command({
    action: 'FINAL_SUBMIT',
    trial_id: trial,
    expected_revision: 0,
    human_confirmation: true,
  });
  const first = () =>
    db
      .selectFrom('submissions')
      .selectAll()
      .where('trial_id', '=', trial)
      .executeTakeFirstOrThrow();
  const submitted = await first();
  await service.recovery(participant.token, await participant.base(), trial, 'START');
  await service.recovery(
    participant.token,
    await participant.base(),
    trial,
    'SUBMIT',
    emptySelections(),
  );
  const qa = await participant.state();
  expect(await service.closeQaSession({ participant_id: qa.participant_id, reason })).toMatchObject(
    { closed: true },
  );
  expect(await first()).toEqual(submitted);
  expect(
    await db
      .selectFrom('v2_recovery_attempts')
      .select('attempt_id')
      .where('trial_id', '=', trial)
      .execute(),
  ).toHaveLength(1);
  expect(
    await db
      .selectFrom('v2_recovery')
      .select('status')
      .where('trial_id', '=', trial)
      .executeTakeFirst(),
  ).toEqual({ status: 'ENDED' });
  expect(
    await db
      .selectFrom('participants')
      .select('status')
      .where('participant_id', '=', qa.participant_id)
      .executeTakeFirst(),
  ).toEqual({ status: 'ACTIVE' });
  const events = await db
    .selectFrom('domain_events')
    .select(['event_type', 'content'])
    .where('session_id', '=', qa.session_id)
    .orderBy('event_sequence')
    .execute();
  expect(events.some((event) => event.event_type === 'SESSION_WITHDRAWN')).toBe(false);
  expect(verifyEventChain(events.map((e) => e.content)).events).toBe(events.length);

  let entered!: (signal: AbortSignal) => void;
  let release!: () => void;
  const inProvider = new Promise<AbortSignal>((resolve) => {
    entered = resolve;
  });
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const provider = testProvider(config);
  const isolated = new ResearchService(db, root, config, {
    async generate(contents, system, signal) {
      entered(signal);
      await gate;
      return provider.generate(contents, system, signal);
    },
  });
  await isolated.createQaCohort();
  let agentUser = await enroll(isolated);
  while ((await agentUser.state()).trials[0]!.mode !== 'C') agentUser = await enroll(isolated);
  const agentTrial = await agentUser.start();
  await isolated.control(
    agentUser.token,
    await agentUser.base(),
    agentTrial,
    'RESUME',
    agentUser.client,
  );
  const { turn_id } = await isolated.chat(
    agentUser.token,
    await agentUser.base(),
    agentTrial,
    'Susun pilihan transport',
  );
  try {
    const signal = await inProvider;
    const active = await agentUser.state();
    expect(
      await isolated.closeQaSession({ participant_id: active.participant_id, reason }),
    ).toMatchObject({ closed: true });
    expect(signal.aborted).toBe(true);
  } finally {
    release();
  }
  expect(await waitTurn(turn_id)).toMatchObject({ status: 'CANCELLED', error_code: reason });
  await expect.poll(() => isolated.aborts.has(turn_id)).toBe(false);
  expect(
    await db
      .selectFrom('v2_tool_receipts')
      .select('turn_id')
      .where('turn_id', '=', turn_id)
      .execute(),
  ).toHaveLength(0);
  expect(await agentUser.state()).toMatchObject({ stage: 'CLOSED_TECHNICAL', read_only: true });
});
