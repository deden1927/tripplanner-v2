import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Content } from '@google/genai';
import { loadScenario } from '../core/packages/scenario-engine/src/index.js';
import { PublicScenarioSchema } from '../core/packages/shared-contracts/src/index.js';
import { canonicalSelection } from '../core/packages/session-runtime/src/plan-store.js';
import { emptySelections, tripCosts } from '../core/packages/domain/src/trip-summary.js';
import { validatePlan } from '../core/packages/validator/src/index.js';
import { displayCatalog } from '../shared/catalog-display.js';
import {
  applyTool,
  invalidLocalSelection,
  localReply,
  localSelection,
  ollamaPrompt,
  toolResponse,
} from './agent.js';
import { ollamaProvider, type OllamaFetch } from './ollama.js';
import type { LocalPin } from './ai-config.js';
import type { Provider } from './gemini.js';

export function qaAgent(pin: LocalPin, root: string, fetcher: OllamaFetch = fetch) {
  return qaToolAgent(ollamaProvider(pin, fetcher), pin.model_id, pin.timeout_ms, root, 'S1');
}

export async function qaScenario(root: string, scenarioId: 'S1' | 'S2' | 'S3') {
  const source = loadScenario(
    await readFile(resolve(root, 'scenarios/drafts', scenarioId + '.json'), 'utf8'),
    {
      environment: 'development',
    },
  );
  const { private: _, ...publicPart } = source.content;
  const scenario = displayCatalog(PublicScenarioSchema.parse(publicPart));
  return { source, scenario };
}

export async function qaToolAgent(
  provider: Provider,
  requestedModel: string,
  timeout: number,
  root: string,
  scenarioId: 'S1' | 'S2' | 'S3',
) {
  const { source, scenario } = await qaScenario(root, scenarioId);
  const contents: Content[] = [
    {
      role: 'user',
      parts: [
        {
          text: 'Susun rencana perjalanan lengkap untuk keluarga dari katalog. Penuhi lima ketentuan. Gunakan update_itinerary untuk menyimpan pilihan dan beri penjelasan singkat.',
        },
      ],
    },
  ];
  let plan = canonicalSelection(scenario, scenario, -1, emptySelections());
  const system = ollamaPrompt('C', scenario, plan);
  const started = performance.now();
  const limit = AbortSignal.timeout(180000);
  const receipts: string[] = [];
  const providerUsage: { model: string | null; usage: unknown }[] = [];
  let accepted = 0;
  let groundingErrors = 0;
  let actionRejected = false;
  for (let round = 0; round < 4; round++) {
    const result = await provider
      .generate(contents, system, AbortSignal.any([limit, AbortSignal.timeout(timeout)]))
      .catch((error: Error) => {
        const result = { status: 'FAILED', code: error.message, ...details() };
        return result;
      });
    if ('status' in result) return result;
    providerUsage.push({ model: result.modelVersion, usage: result.usage });
    contents.push(result.content);
    let replied = false;
    const parts: NonNullable<Content['parts']> = [];
    for (const part of result.content.parts ?? []) {
      const call = part.functionCall;
      if (!call?.name) continue;
      if (receipts.length >= 12) return { status: 'FAILED', code: 'AGENT_LIMIT', ...details() };
      let output: unknown;
      if (call.name === 'respond_to_participant') {
        const reply = localReply(call.args, scenario);
        output = reply.output;
        replied = reply.accepted;
        if (reply.accepted) accepted++;
        else groundingErrors++;
      } else {
        const selection =
          call.name === 'update_itinerary'
            ? localSelection(call.args, plan, scenario)
            : applyTool(call.name, call.args, plan, scenario);
        if (!selection) {
          output = invalidLocalSelection;
          actionRejected = true;
          groundingErrors++;
        } else {
          actionRejected = false;
          accepted++;
          plan = canonicalSelection(scenario, scenario, plan.revision, selection);
          output = {
            status: 'COMMITTED_QA_MEMORY',
            revision: plan.revision,
            selections: plan,
            costs: tripCosts(scenario, plan),
          };
        }
      }
      receipts.push(call.name);
      parts.push(...toolResponse(call.name, call.id ?? String(receipts.length), output).parts!);
    }
    if (parts.length) contents.push({ role: 'user', parts });
    if (replied && plan.revision > 0 && !actionRejected)
      return { status: 'AGENT_EXECUTED_QA', ...details() };
  }
  return { status: 'FAILED', code: 'AGENT_LIMIT', ...details() };

  function details() {
    const report = validatePlan(source, plan, { evaluated_at: new Date().toISOString() });
    return {
      scope: 'ISOLATED_QA_MEMORY',
      mechanism: 'NATIVE_TOOL_CALLING',
      scenario_id: scenario.scenario_id,
      complete: report.is_complete,
      committed: plan.revision > 0,
      constraints_passed: report.constraints_passed,
      constraints: report.constraint_results.map(({ constraint_id, status }) => ({
        constraint_id,
        status,
      })),
      requested_model: requestedModel,
      response_model: providerUsage.at(-1)?.model ?? null,
      tool_calls: receipts,
      accepted_tool_call_count: accepted,
      grounding_errors: groundingErrors,
      usage: providerUsage,
      duration_ms: Math.round(performance.now() - started),
    };
  }
}
