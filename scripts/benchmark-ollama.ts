import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { cpus, freemem, totalmem } from 'node:os';
import { resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { configuration } from '../backend/config.js';
import { createDatabase, initialize } from '../backend/db.js';
import { ResearchService } from '../backend/service.js';
import { localDefaults, localModel } from '../backend/ai-config.js';
import { ollamaConversation, verifyLocalPin } from '../backend/ollama.js';
import { generateManifest } from '../core/scripts/generate-manifest.js';
import { loadScenario } from '../core/packages/scenario-engine/src/index.js';
import { validatePlan } from '../core/packages/validator/src/index.js';
import { PlanSelectionsSchema } from '../core/packages/shared-contracts/src/runtime.js';
import { startTestPostgres } from '../tests/postgres.js';

const root = resolve('core');
const scenarios = ['S1', 'S2', 'S3'] as const;
const repeats = Number(process.env.OLLAMA_BENCH_REPEATS ?? 1);
if (!Number.isInteger(repeats) || repeats < 1 || repeats > 3)
  throw new Error('BENCH_REPEATS_INVALID');
const agentRuns: unknown[] = [];
const chatRuns: unknown[] = [];
const report = {
  at: new Date().toISOString(),
  scope: 'ISOLATED_SYNTHETIC_QA',
  model: localModel,
  runtime: null as unknown,
  repeats_per_scenario: repeats,
  host_ram_bytes: totalmem(),
  chat_runs: chatRuns,
  agent_runs: agentRuns,
  bare_chat: null as unknown,
  fatal_error: null as string | null,
};
const path = process.env.OLLAMA_BENCH_REPORT ?? 'artifacts/ollama-benchmark.json';
const save = async () => writeFile(path, JSON.stringify(report, null, 2));
const assert = (valid: unknown, code: string) => {
  if (!valid) throw new Error(code);
};
const waitCpu = () =>
  cpus().reduce(
    (clock, { times }) => ({
      idle: clock.idle + times.idle,
      total: clock.total + Object.values(times).reduce((a, b) => a + b, 0),
    }),
    { idle: 0, total: 0 },
  );
let pg: Awaited<ReturnType<typeof startTestPostgres>> | undefined;
let db: ReturnType<typeof createDatabase> | undefined;
let service: ResearchService | undefined;
const requests = {
  B: 'Buat satu saran yang bisa saya terapkan. Bandingkan transportasi dan penginapan menurut akses keluarga, biaya, jadwal, dan pantangan makanan. Gunakan katalog dan sarankan pilihan yang sesuai anggaran.',
  C: 'Susun rencana liburan lengkap untuk keluarga. Gunakan update_itinerary untuk memilih transportasi pergi dan pulang, penginapan, kegiatan, makanan, serta masukkan biaya wajib yang berlaku. Ikuti semua ketentuan katalog.',
};
await mkdir('artifacts', { recursive: true });
try {
  const pin = await verifyLocalPin(localDefaults());
  report.runtime = pin;
  if (process.env.OLLAMA_BENCH_SKIP_BARE !== 'true') {
    const first = [
      {
        role: 'user',
        content: 'Ingat kata Angsana untuk pengujian lokal. Balas singkat dalam Bahasa Indonesia.',
      },
    ];
    const start = performance.now();
    const answer = await ollamaConversation(pin, first);
    const next = await ollamaConversation(pin, [
      ...first,
      { role: 'assistant', content: answer.text },
      { role: 'user', content: 'Kata apa yang saya minta untuk diingat?' },
    ]);
    report.bare_chat = {
      elapsed_ms: Math.round(performance.now() - start),
      first: answer,
      multiturn: next,
      recall: /angsana/i.test(next.text),
    };
    await save();
  }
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
  const app = new ResearchService(
    db,
    root,
    configuration({ NODE_ENV: 'test', GEMINI_MODEL: 'gemini-4-hydrogen' }),
  );
  service = app;
  await app.initialize();
  await app.chooseProvider('ollama');

  type RunMode = 'B' | 'C';
  async function participant(mode: RunMode, scenarioId: string) {
    for (let attempt = 0; attempt < 30; attempt++) {
      const client = randomUUID();
      const { token } = await app.enroll({
        participant_name: 'Peserta Fiktif Tolok Ukur Ollama',
        command_id: randomUUID(),
        client_id: client,
        tutorial_completed: true,
        consent: true,
        adult: true,
        understands_human_final: true,
        ai_experience: 'SOMETIMES',
        network_consent: true,
      });
      const state = () => app.state(token, client);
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
        const result = await app.command(token, { ...(await base()), ...fields });
        assert(result.ok, String(result.error_code ?? 'QA_COMMAND_FAILED'));
        return result;
      };
      const handle = { token, client, state, base, command };
      const s = await state();
      const target = s.trials.find(
        (trial) => trial.mode === mode && trial.scenario_id === scenarioId,
      );
      if (!target) {
        await command({ action: 'WITHDRAW' });
        continue;
      }
      for (const trial of s.trials) {
        await command({ action: 'PREPARE_TRIAL', trial_id: trial.trial_id });
        await command({ action: 'START_TRIAL', trial_id: trial.trial_id });
        if (trial.trial_id === target.trial_id) return { ...handle, target };
        await command({
          action: 'FINAL_SUBMIT',
          trial_id: trial.trial_id,
          expected_revision: 0,
          human_confirmation: true,
        });
        await app.recovery(token, await base(), trial.trial_id, 'SKIP');
        await app.form(token, await base(), `TLX_${trial.period}`, trial.trial_id, {
          status: 'REFUSED',
          answers: null,
        });
      }
    }
    throw new Error('QA_SCENARIO_ASSIGNMENT_UNAVAILABLE');
  }
  for (const scenario of scenarios) {
    const loaded = loadScenario(
      await readFile(resolve(root, 'scenarios/drafts', scenario + '.json'), 'utf8'),
      { environment: 'test' },
    );
    for (const mode of ['B', 'C'] as const) {
      if (mode === 'B' && process.env.OLLAMA_BENCH_AGENT_ONLY === 'true') continue;
      for (let attempt = 1; attempt <= (mode === 'C' ? repeats : 1); attempt++) {
        if (attempt > 1 || scenario !== 'S1' || mode === 'C') await app.createQaCohort();
        const run: Record<string, unknown> = { scenario, attempt, mode, status: 'FAIL' };
        (mode === 'C' ? agentRuns : chatRuns).push(run);
        const start = performance.now();
        const memoryBefore = freemem();
        let minimumFree = memoryBefore;
        const cpuBefore = waitCpu();
        const memoryTimer = setInterval(() => {
          minimumFree = Math.min(minimumFree, freemem());
        }, 250);
        try {
          const user = await participant(mode, scenario);
          const { target, token, client, base, command, state } = user;
          if (mode === 'C')
            await app.control(token, await base(), target.trial_id, 'RESUME', client);
          const turns: Record<string, unknown>[] = [];
          run.turns = turns;
          async function chat(prompt: string) {
            const began = performance.now();
            const { turn_id } = await app.chat(token, await base(), target.trial_id, prompt);
            const dbTurn = () =>
              db!
                .selectFrom('v2_ai_turns')
                .select(['status', 'error_code', 'response'])
                .where('turn_id', '=', turn_id)
                .executeTakeFirstOrThrow();
            let row = await dbTurn();
            while (
              ['QUEUED', 'RUNNING'].includes(row.status) &&
              performance.now() - began < 185000
            ) {
              await command({ action: 'ACQUIRE_WRITER' });
              if (mode === 'C')
                await app.heartbeat(token, await base(), target.trial_id, client, true);
              await sleep(1250);
              row = await dbTurn();
            }
            const toolRows = await db!
              .selectFrom('v2_tool_receipts')
              .select(['tool_name', 'status', 'actor', 'execution_ms'])
              .where('turn_id', '=', turn_id)
              .execute();
            const exchanges = await db!
              .selectFrom('v2_ai_exchanges')
              .select(['latency_ms', 'usage', 'status', 'response_content'])
              .where('turn_id', '=', turn_id)
              .execute();
            const attempted = exchanges.reduce(
              (n, e) => n + ((e.response_content as { parts?: unknown[] })?.parts?.length ?? 0),
              0,
            );
            turns.push({
              status: row.status,
              error: row.error_code,
              duration_ms: Math.round(performance.now() - began),
              reply: row.response,
              tool_receipts: toolRows,
              attempted_tool_calls: attempted,
              validated_tool_calls: toolRows.filter((t) => t.status === 'SUCCESS').length,
              exchanges: exchanges.map(({ response_content: _, ...data }) => data),
            });
            assert(row.status === 'COMPLETED', row.error_code ?? 'QA_TURN_TIMEOUT');
            return turn_id;
          }
          const first = await chat(requests[mode]);
          if (mode === 'B') {
            const proposed = await db
              .selectFrom('v2_proposals')
              .selectAll()
              .where('turn_id', '=', first)
              .executeTakeFirst();
            run.unchanged_until_accept =
              (await state()).plan && ((await state()).plan as { revision: number }).revision === 0;
            if (proposed) {
              await app.decide(token, await base(), target.trial_id, proposed.proposal_id, true);
              run.accept_committed = ((await state()).plan as { revision: number }).revision === 1;
            }
            if (scenario === 'S1' && process.env.OLLAMA_BENCH_SKIP_FOLLOWUP !== 'true') {
              const second = await chat(
                'Tinjau saran Anda sebelumnya dengan mengutamakan pantangan makanan. Jika perlu, usulkan satu perubahan pada rencana agar bisa saya tinjau.',
              );
              const proposal = await db
                .selectFrom('v2_proposals')
                .selectAll()
                .where('turn_id', '=', second)
                .executeTakeFirst();
              if (proposal) {
                const before = ((await state()).plan as { revision: number }).revision;
                await app.decide(token, await base(), target.trial_id, proposal.proposal_id, false);
                run.reject_preserved_revision =
                  ((await state()).plan as { revision: number }).revision === before;
              }
              run.multiturn = true;
            }
          } else {
            const current = (await state()).plan;
            const original = validatePlan(loaded, current, {
              evaluated_at: new Date().toISOString(),
            });
            run.complete = original.is_complete;
            run.constraints_passed = original.constraints_passed;
            run.constraints = original.constraint_results.map(
              ({ constraint_id, status, machine_readable_reason }) => ({
                constraint_id,
                status,
                machine_readable_reason,
              }),
            );
            run.agent_database_revisions = (
              await db
                .selectFrom('plan_revisions')
                .select('revision')
                .where('trial_id', '=', target.trial_id)
                .where('actor_kind', '=', 'AGENT')
                .execute()
            ).length;
            run.agent_did_not_submit = !(await db
              .selectFrom('submissions')
              .select('submission_id')
              .where('trial_id', '=', target.trial_id)
              .executeTakeFirst());
            await app.control(token, await base(), target.trial_id, 'PAUSE', client);
            run.pause_observed =
              ((await state()) as { control?: { status: string } }).control?.status === 'PAUSED';
            await app.control(token, await base(), target.trial_id, 'RESUME', client);
            run.resume_observed =
              ((await state()) as { control?: { status: string } }).control?.status === 'ACTIVE';
            await app.control(token, await base(), target.trial_id, 'TAKEOVER', client);
            run.takeover_observed =
              ((await state()) as { control?: { status: string } }).control?.status ===
              'TAKEN_OVER';
            const revision = (current as { revision: number }).revision;
            await command({
              action: 'SAVE_PLAN',
              trial_id: target.trial_id,
              expected_revision: revision,
              selections: PlanSelectionsSchema.strip().parse(current),
            });
            run.manual_save = ((await state()).plan as { revision: number }).revision > revision;
            const final = await command({
              action: 'FINAL_SUBMIT',
              trial_id: target.trial_id,
              expected_revision: ((await state()).plan as { revision: number }).revision,
              human_confirmation: true,
            });
            run.human_final_receipt = Boolean(final.submission_id);
          }
          run.status = 'PASS';
        } catch (error) {
          run.error =
            (error as { code?: string; message: string }).code ?? (error as Error).message;
        } finally {
          clearInterval(memoryTimer);
          const cpuAfter = waitCpu();
          const total = cpuAfter.total - cpuBefore.total;
          run.duration_ms = Math.round(performance.now() - start);
          run.free_ram_before_bytes = memoryBefore;
          run.minimum_free_ram_bytes = minimumFree;
          run.average_host_cpu_pct =
            total > 0
              ? Math.round(100 * (1 - (cpuAfter.idle - cpuBefore.idle) / total) * 10) / 10
              : null;
          try {
            const list = (await fetch('http://127.0.0.1:11434/api/ps', {
              redirect: 'error',
              signal: AbortSignal.timeout(2000),
            }).then((r) => r.json())) as {
              models: { name: string; size: number; size_vram: number; context_length: number }[];
            };
            run.loaded_model = list.models.find((model) => model.name === localModel) ?? null;
          } catch {
            run.loaded_model = null;
          }
          await save();
          console.log(
            JSON.stringify({
              scenario,
              mode,
              attempt,
              status: run.status,
              error: run.error,
              complete: run.complete,
              constraints_passed: run.constraints_passed,
              duration_ms: run.duration_ms,
            }),
          );
        }
      }
    }
  }
} catch (error) {
  report.fatal_error = (error as Error).message;
  process.exitCode = 1;
} finally {
  for (const abort of service?.aborts.values() ?? []) abort.abort();
  await db?.destroy();
  await pg?.cluster.stop();
  await save();
  if (report.fatal_error) console.log(report.fatal_error);
}
