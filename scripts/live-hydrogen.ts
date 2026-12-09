import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { resolve, sep } from 'node:path';
import { spawn } from 'node:child_process';
import type { Content } from '@google/genai';
import { configuration } from '../backend/config.js';
import { geminiProvider, safeError, type Provider } from '../backend/gemini.js';
import { ResearchService } from '../backend/service.js';
import { createDatabase, initialize } from '../backend/db.js';
import { PlanSelectionsSchema } from '../core/packages/shared-contracts/src/runtime.js';
import { applyTool } from '../backend/agent.js';
import { startTestPostgres } from '../tests/postgres.js';
const assert = (value: unknown, code: string) => {
  if (!value) throw new Error(code);
};
process.env.NODE_ENV = 'test';
const config = configuration({ ...process.env, NODE_ENV: 'test', V2_MOCK_GEMINI: 'false' });
const participantName = 'Peserta Fiktif QA Hydrogen';
await mkdir('artifacts', { recursive: true });
const report: Record<string, unknown> = {
  at: new Date().toISOString(),
  scope: 'ISOLATED_AUTOMATED_QA_ONLY',
  provider: 'GEMINI',
  model: config.publicConfig.model_id,
  configuration: config.publicConfig,
  status: 'NOT_RUN',
  b_multiturn: 'NOT_VERIFIED',
  c_tool_commit: 'NOT_VERIFIED',
  api_key_logged: false,
};
let pg: Awaited<ReturnType<typeof startTestPostgres>> | undefined,
  db: ReturnType<typeof createDatabase> | undefined,
  service: ResearchService | undefined;
let externalCalls = 0;
const onlyC = process.env.LIVE_QA_ONLY_C === 'true';
try {
  assert(config.env.GEMINI_API_KEY, 'GEMINI_KEY_MISSING');
  assert(config.publicConfig.model_id === 'gemini-4-hydrogen', 'HYDROGEN_MODEL_REQUIRED');
  pg = await startTestPostgres();
  await pg.cluster.createDatabase('tripplanner_v2_test');
  db = createDatabase(pg.url.replace(/\/postgres$/, '/tripplanner_v2_test'));
  await initialize(db, resolve('core'));
  const real = geminiProvider(config);
  const bounded: Provider = {
    async generate(contents, system, signal) {
      assert(
        !JSON.stringify({ contents, system }).includes(participantName),
        'QA_IDENTITY_IN_GEMINI_REQUEST',
      );
      if (++externalCalls > 6) throw new Error('LIVE_SMOKE_CALL_LIMIT');
      try {
        return await real.generate(contents, system, signal);
      } catch (error) {
        const message = String((error as Error).message)
          .split(config.env.GEMINI_API_KEY!)
          .join('[REDACTED]')
          .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED]')
          .slice(0, 1600);
        report.provider_failure = {
          http_status: (error as { status?: number }).status ?? null,
          message,
        };
        throw error;
      }
    },
  };
  service = new ResearchService(db, resolve('core'), config, bounded);
  await service.initialize();
  const client = randomUUID();
  const enrollment = await service.enroll({
    command_id: randomUUID(),
    client_id: client,
    tutorial_completed: true,
    consent: true,
    adult: true,
    understands_human_final: true,
    network_consent: true,
    ai_experience: 'NEVER',
    participant_name: participantName,
  });
  const token = enrollment.token;
  const state = () => service!.state(token, client);
  const base = async () => {
    const s = await state();
    return {
      command_id: randomUUID(),
      client_id: client,
      writer_epoch: s.writer_epoch!,
      expected_session_revision: s.stage_revision,
    };
  };
  const command = async (fields: Record<string, unknown>) => {
    const response = await service!.command(token, { ...(await base()), ...fields });
    assert(response.ok, 'QA_COMMAND_FAILED');
    return response;
  };
  const wait = async (turnId: string, id: string) => {
    const until = Date.now() + 130000;
    let lastPulse = 0;
    while (Date.now() < until) {
      const row = await db!
        .selectFrom('v2_ai_turns')
        .selectAll()
        .where('turn_id', '=', turnId)
        .executeTakeFirstOrThrow();
      if (!['QUEUED', 'RUNNING'].includes(row.status)) {
        assert(row.status === 'COMPLETED', row.error_code ?? 'QA_AI_TURN_FAILED');
        return row;
      }
      if (Date.now() - lastPulse > 1800) {
        await command({ action: 'ACQUIRE_WRITER' });
        await service!.heartbeat(token, await base(), id, client, true);
        lastPulse = Date.now();
      }
      await new Promise((r) => setTimeout(r, 250));
    }
    throw new Error('QA_TURN_TIMEOUT');
  };
  const trials: Record<string, unknown>[] = [];
  for (let period = 1; period <= 3; period++) {
    let s = await state();
    const id = s.current_trial_id!;
    await command({ action: 'PREPARE_TRIAL', trial_id: id });
    await command({ action: 'START_TRIAL', trial_id: id });
    s = await state();
    const trial = s.trials.find((t) => t.trial_id === id)!;
    console.log('LIVE_QA_MODE_START ' + trial.mode);
    const pack = await db
      .selectFrom('scenario_packs')
      .select('content')
      .where('checksum', '=', trial.scenario_checksum)
      .executeTakeFirstOrThrow();
    const scenario = (pack.content as { slots: { slot_id: string; option_ids: string[] }[] }).slots;
    const slot = scenario[0]!,
      option = slot.option_ids[0]!;
    if (trial.mode !== 'A' && (!onlyC || trial.mode === 'C')) {
      if (trial.mode === 'C') await service.control(token, await base(), id, 'RESUME', client);
      const turn = await service.chat(
        token,
        await base(),
        id,
        `QA teknis: pilih transport dengan select_transport memakai slot_id="${slot.slot_id}" dan option_id="${option}". Data sudah ada pada konteks, tidak perlu tool baca. Lalu panggil respond_to_participant dengan message="Silakan periksa rincian katalog." dan option_ids=["${option}"]. Jangan kirim hasil akhir.`,
      );
      await wait(turn.turn_id, id);
      s = await state();
      if (trial.mode === 'B') {
        assert((s.plan as { revision: number }).revision === 0, 'QA_B_CHANGED_WITHOUT_HUMAN');
        const proposal = await db
          .selectFrom('v2_proposals')
          .selectAll()
          .where('turn_id', '=', turn.turn_id)
          .executeTakeFirstOrThrow();
        await service.decide(token, await base(), id, proposal.proposal_id, true);
        assert(
          ((await state()).plan as { revision: number }).revision === 1,
          'QA_B_ACCEPT_NOT_COMMITTED',
        );
        const second = await service.chat(
          token,
          await base(),
          id,
          `Lanjutkan percakapan tanpa perubahan rencana. Panggil hanya respond_to_participant dengan message="Pilihan sebelumnya sudah diterima, silakan periksa katalog." dan option_ids=["${option}"].`,
        );
        await wait(second.turn_id, id);
        assert(
          ((await state()).plan as { revision: number }).revision === 1,
          'QA_B_FOLLOWUP_MUTATED',
        );
        const history = await db
          .selectFrom('v2_ai_exchanges')
          .select('request_content')
          .where('turn_id', '=', second.turn_id)
          .where('round', '=', 0)
          .executeTakeFirstOrThrow();
        assert(
          (history.request_content as Content[]).some((c) => c.parts?.some((p) => p.functionCall)),
          'QA_NATIVE_HISTORY_MISSING',
        );
        report.b_multiturn = 'PASS';
      } else {
        assert((s.plan as { revision: number }).revision >= 1, 'QA_C_NO_COMMIT');
        const agent = await db
          .selectFrom('plan_revisions')
          .select('actor_kind')
          .where('trial_id', '=', id)
          .where('revision', '=', 1)
          .executeTakeFirstOrThrow();
        assert(agent.actor_kind === 'AGENT', 'QA_C_ACTOR_INVALID');
        assert(
          (
            await db
              .selectFrom('submissions')
              .select('submission_id')
              .where('trial_id', '=', id)
              .execute()
          ).length === 0,
          'QA_AGENT_FINAL_SUBMITTED',
        );
        await service.control(token, await base(), id, 'PAUSE', client);
        s = await state();
        const actual = await db
          .selectFrom('trials')
          .selectAll()
          .where('trial_id', '=', id)
          .executeTakeFirstOrThrow();
        const publicScenario = await db
          .transaction()
          .execute((tx) => service!.scenario(tx, actual));
        const corrected = applyTool(
          'select_transport',
          { slot_id: slot.slot_id, option_id: slot.option_ids[1] ?? option },
          PlanSelectionsSchema.strip().parse(s.plan),
          publicScenario,
        );
        await command({
          action: 'SAVE_PLAN',
          trial_id: id,
          expected_revision: (s.plan as { revision: number }).revision,
          selections: corrected,
        });
        await service.control(token, await base(), id, 'TAKEOVER', client);
        report.c_tool_commit = 'PASS';
        report.c_pause_takeover_human_correction = 'PASS';
      }
    }
    s = await state();
    await command({
      action: 'FINAL_SUBMIT',
      trial_id: id,
      expected_revision: (s.plan as { revision: number }).revision,
      human_confirmation: true,
    });
    await service.recovery(token, await base(), id, 'SKIP');
    await service.form(token, await base(), `TLX_${period}`, id, {
      status: 'REFUSED',
      answers: null,
    });
    trials.push({
      period,
      mode: trial.mode,
      final_actor: 'HUMAN',
      scope: 'AUTOMATED_QA_NOT_RESEARCH_RESULT',
    });
  }
  await service.form(token, await base(), 'DEBRIEF', null, {
    status: 'REFUSED',
    answers: Array(6).fill(''),
  });
  assert((await state()).stage === 'COMPLETE', 'QA_SESSION_NOT_COMPLETE');
  const exchanges = await db
    .selectFrom('v2_ai_exchanges')
    .select(['model_id', 'model_version', 'round', 'status', 'latency_ms', 'usage'])
    .execute();
  const receipts = await db
    .selectFrom('v2_tool_receipts')
    .select(['tool_name', 'actor', 'revision', 'status'])
    .execute();
  Object.assign(report, {
    status: 'PASS',
    trials,
    model_exchanges: exchanges,
    tool_receipts: receipts,
    external_calls: externalCalls,
    default_database_participants_added: 0,
  });
} catch (error) {
  Object.assign(report, {
    status: 'FAIL',
    reason:
      error instanceof Error && /^[A-Z_0-9]+$/.test(error.message)
        ? error.message
        : safeError(error),
    external_calls: externalCalls,
  });
  process.exitCode = 1;
} finally {
  for (const abort of service?.aborts.values() ?? []) abort.abort();
  if (db) {
    report.observed_tool_receipts = await db
      .selectFrom('v2_tool_receipts')
      .select(['tool_name', 'actor', 'revision', 'status'])
      .execute();
    report.observed_exchanges = await db
      .selectFrom('v2_ai_exchanges')
      .select(['model_id', 'model_version', 'round', 'status', 'latency_ms'])
      .execute();
  }
  await db?.destroy();
  if (pg) {
    const directory = resolve(
      (pg.cluster as unknown as { options: { databaseDir: string } }).options.databaseDir,
    );
    assert(directory.startsWith(resolve('.local') + sep), 'QA_DATABASE_PATH_INVALID');
    const exit = await new Promise<number>((done) => {
      const child = spawn(
        resolve('node_modules/@embedded-postgres/windows-x64/native/bin/pg_ctl.exe'),
        ['stop', '-D', directory, '-m', 'fast', '-w', '-t', '15'],
        { stdio: 'ignore', windowsHide: true },
      );
      child.once('exit', (code) => done(code ?? 1));
      child.once('error', () => done(1));
    });
    report.qa_database_stopped = exit === 0;
  }
  await writeFile(
    process.env.LIVE_QA_REPORT ?? 'artifacts/hydrogen-live-smoke.json',
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
}
