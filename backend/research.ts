import type { Kysely } from 'kysely';
import type { Database } from '../core/database/client.js';
import { PlanSelectionsSchema } from '../core/packages/shared-contracts/src/runtime.js';
import { managed, qaScopes, type Category } from '../shared/management.js';
import { namePattern } from './identity.js';
function aiProvenance(value: unknown) {
  const config = (value ?? {}) as Record<string, unknown>;
  return {
    ai_provider: ['GEMINI', 'OLLAMA', 'JEROUTER', 'TEST_ONLY_MOCK'].includes(
      String(config.provider),
    )
      ? (config.provider as string)
      : null,
    ai_model: typeof config.model_id === 'string' ? config.model_id : null,
    requested_model: typeof config.model_id === 'string' ? config.model_id : null,
    credential_version: config.credential_version ?? null,
    max_output_tokens: config.max_output_tokens ?? null,
    tool_schema_version: config.tool_version ?? null,
    model_digest: config.model_digest ?? null,
    ollama_version: config.ollama_version ?? null,
    temperature: config.temperature ?? null,
    context_length: config.context_length ?? null,
    thinking_enabled: config.thinking_enabled ?? null,
    prompt_version: config.prompt_version ?? null,
    tool_execution: config.tool_execution ?? null,
  };
}
const tokens = (value: unknown, field = 'totalTokenCount') => {
  const total = (value as Record<string, unknown> | null)?.[field];
  return typeof total === 'number' ? total : null;
};
export function semanticChange(a: unknown, b: unknown) {
  const norm = (v: unknown) => {
    const s = PlanSelectionsSchema.strip().parse(v);
    return JSON.stringify(
      ['transport', 'accommodations', 'activities', 'meals'].map((k) => [
        k,
        [...s[k as 'transport']].sort((a, b) => a.slot_id.localeCompare(b.slot_id)),
      ]),
    );
  };
  return norm(a) !== norm(b);
}
export async function researchData(db: Kysely<Database>) {
  const participants = await db
    .selectFrom('v2_enrollments')
    .innerJoin('sessions', 'sessions.session_id', 'v2_enrollments.session_id')
    .innerJoin('v2_studies', 'v2_studies.study_id', 'v2_enrollments.study_id')
    .innerJoin('participants', 'participants.participant_id', 'v2_enrollments.participant_id')
    .innerJoin('runtime_cohorts', 'runtime_cohorts.cohort_id', 'sessions.cohort_id')
    .innerJoin('assignments', 'assignments.assignment_id', 'sessions.assignment_id')
    .innerJoin('allocation_slots as slot', (j) =>
      j
        .onRef('slot.cohort_id', '=', 'assignments.cohort_id')
        .onRef('slot.slot_id', '=', 'assignments.slot_id'),
    )
    .leftJoin(
      'v2_participant_identity as identity',
      'identity.participant_id',
      'v2_enrollments.participant_id',
    )
    .select([
      'v2_enrollments.participant_id',
      'v2_enrollments.participant_code',
      'v2_enrollments.session_id',
      'v2_enrollments.data_scope',
      'v2_enrollments.consented_at',
      'sessions.stage',
      'sessions.study_version_id',
      'sessions.runtime_manifest_checksum',
      'sessions.cohort_id',
      'runtime_cohorts.cohort_kind',
      'participants.synthetic',
      'slot.mode_order',
      'slot.scenario_order',
      'identity.participant_name',
      'v2_studies.content as ai_configuration',
    ])
    .execute();
  const trials = await db
    .selectFrom('trials')
    .leftJoin('submissions', 'submissions.trial_id', 'trials.trial_id')
    .select([
      'trials.trial_id',
      'trials.session_id',
      'trials.participant_id',
      'trials.phase',
      'trials.period',
      'trials.mode',
      'trials.scenario_id',
      'trials.status',
      'trials.started_at',
      'trials.closed_at',
      'trials.missing_reason',
      'trials.app_version',
      'trials.scenario_version',
      'trials.validator_version',
      'trials.ai_policy_version',
      'trials.runtime_manifest_checksum',
      'submissions.verified_task_success',
      'submissions.closure_kind',
      'submissions.admitted_at',
      'submissions.state_hash',
      'submissions.outcome_classification',
    ])
    .where('trials.phase', '=', 'core')
    .execute();
  const revisions = await db
    .selectFrom('plan_revisions')
    .selectAll()
    .orderBy('trial_id')
    .orderBy('revision')
    .execute();
  const ai = await db
    .selectFrom('v2_ai_exchanges')
    .innerJoin('v2_ai_turns', 'v2_ai_turns.turn_id', 'v2_ai_exchanges.turn_id')
    .select([
      'v2_ai_turns.trial_id',
      'v2_ai_exchanges.started_at',
      'v2_ai_exchanges.ended_at',
      'v2_ai_exchanges.latency_ms',
      'v2_ai_exchanges.usage',
      'v2_ai_exchanges.model_version',
    ])
    .execute();
  const intervals = await db.selectFrom('v2_observations').selectAll().execute();
  const turns = await db.selectFrom('v2_ai_turns').selectAll().orderBy('started_at').execute();
  const exchanges = await db
    .selectFrom('v2_ai_exchanges')
    .selectAll()
    .orderBy('started_at')
    .execute();
  const tools = await db.selectFrom('v2_tool_receipts').selectAll().execute();
  const results = trials.map((t) => {
    const rows = revisions.filter((r) => r.trial_id === t.trial_id);
    let manual = 0;
    for (let i = 1; i < rows.length; i++) {
      if (
        rows[i]!.actor_kind === 'HUMAN' &&
        semanticChange(rows[i - 1]!.content, rows[i]!.content) &&
        (!t.admitted_at || rows[i]!.created_at <= t.admitted_at)
      )
        manual++;
    }
    const waits = ai.filter((a) => a.trial_id === t.trial_id);
    const trialTurns = turns.filter((turn) => turn.trial_id === t.trial_id);
    const turnIds = new Set(trialTurns.map((turn) => turn.turn_id));
    const toolReceipts = tools.filter((tool) => turnIds.has(tool.turn_id));
    const execution = toolReceipts.flatMap((tool) =>
      tool.execution_ms === null ? [] : [tool.execution_ms],
    );
    const counts = waits.flatMap((wait) => tokens(wait.usage) ?? []);
    const spans = intervals.filter((a) => a.trial_id === t.trial_id && a.kind === 'REVIEW');
    let overlap = 0;
    for (const s of spans) {
      const end = s.ended_at?.getTime() ?? Math.min(Date.now(), s.last_seen_at.getTime() + 5000);
      for (const w of waits)
        overlap += Math.max(
          0,
          Math.min(end, w.ended_at.getTime()) -
            Math.max(s.started_at.getTime(), w.started_at.getTime()),
        );
    }
    return {
      ...t,
      data_scope: participants.find((p) => p.session_id === t.session_id)?.data_scope,
      model_configuration_scope: 'PINNED_PER_STUDY',
      completion_time_ms:
        t.closure_kind === 'HUMAN_SUBMIT' &&
        t.verified_task_success !== null &&
        t.started_at &&
        t.admitted_at
          ? t.admitted_at.getTime() - t.started_at.getTime()
          : null,
      first_submit_elapsed_ms:
        t.closure_kind === 'HUMAN_SUBMIT' && t.started_at && t.admitted_at
          ? t.admitted_at.getTime() - t.started_at.getTime()
          : null,
      time_censored: t.closure_kind === 'TIMEOUT',
      primary_manual_actions: manual,
      agent_actions: rows.filter((r) => r.actor_kind === 'AGENT').length,
      ai_waiting_ms: waits.reduce((n, a) => n + a.latency_ms, 0),
      agent_execution_ms: execution.length ? execution.reduce((sum, n) => sum + n, 0) : null,
      tool_call_count: toolReceipts.length,
      token_count: counts.length ? counts.reduce((sum, n) => sum + n, 0) : null,
      response_model:
        waits
          .filter((w) => w.model_version !== null)
          .sort((a, b) => a.ended_at.getTime() - b.ended_at.getTime())
          .at(-1)?.model_version ?? null,
      technical_error:
        trialTurns.flatMap((turn) => (turn.error_code ? [turn.error_code] : [])).at(-1) ?? null,
      review_observed_proxy_ms: spans.reduce(
        (n, s) =>
          n +
          (s.server_duration_ms ??
            Math.max(
              0,
              Math.min(Date.now(), s.last_seen_at.getTime() + 5000) - s.started_at.getTime(),
            )),
        0,
      ),
      review_ai_wait_overlap_ms: overlap,
      review_is_attention: false,
      recovery_excluded_from_primary: true,
    };
  });
  const forms = await db.selectFrom('v2_forms').selectAll().execute();
  const events = await db
    .selectFrom('domain_events')
    .selectAll()
    .orderBy('timestamp_utc')
    .execute();
  const recovery = await db.selectFrom('v2_recovery_attempts').selectAll().execute();
  const deviations = await db.selectFrom('technical_deviations').selectAll().execute();
  const exclusions = await db
    .selectFrom('v2_data_exclusions as e')
    .innerJoin('v2_data_management_audit as a', 'a.action_id', 'e.action_id')
    .selectAll('e')
    .select(['a.reason', 'a.recorded_at'])
    .execute();
  const direct = new Map(exclusions.map((e) => [`${e.category}:${e.row_id}`, e]));
  const affected = new Map(
    exclusions.filter((e) => e.trial_id === null).map((e) => [e.session_id, e]),
  );
  const affectedTrials = new Map(
    exclusions.filter((e) => e.trial_id !== null).map((e) => [e.trial_id, e]),
  );
  const byTrial = new Map(trials.map((t) => [t.trial_id, t]));
  const bySession = new Map(participants.map((p) => [p.session_id, p]));
  const byTurn = new Map(turns.map((t) => [t.turn_id, t]));
  const annotate = <T extends object>(
    category: Category | 'exchanges' | 'tools' | 'intervals' | 'deviations',
    rows: T[],
  ) =>
    rows.flatMap((row) => {
      const data = row as Record<string, unknown>;
      const turn = byTurn.get(String(data.turn_id ?? ''));
      const trialId = (data.trial_id ?? turn?.trial_id ?? null) as string | null;
      const sessionId = (data.session_id ??
        turn?.session_id ??
        byTrial.get(trialId ?? '')?.session_id) as string | undefined;
      const p = bySession.get(sessionId ?? '');
      if (!p) return [];
      const id = Object.hasOwn(managed, category)
        ? String(data[managed[category as Category].key])
        : null;
      const exclusion =
        direct.get(`${category}:${id}`) ??
        direct.get(`participants:${p.participant_id}`) ??
        (turn && direct.get(`turns:${turn.turn_id}`));
      const impact =
        category === 'results'
          ? (affectedTrials.get(trialId ?? '') ?? affected.get(p.session_id))
          : undefined;
      const metadata = aiProvenance(p.ai_configuration);
      const manual = trialId && byTrial.get(trialId)?.mode === 'A';
      return [
        {
          ...row,
          participant_id: p.participant_id,
          session_id: p.session_id,
          trial_id: trialId,
          participant_code: p.participant_code,
          participant_name: p.participant_name,
          data_scope: p.data_scope,
          ...metadata,
          ...(manual
            ? {
                ai_provider: 'NONE',
                ai_model: null,
                requested_model: null,
                credential_version: null,
                max_output_tokens: null,
                tool_schema_version: null,
                model_digest: null,
                ollama_version: null,
                context_length: null,
                thinking_enabled: null,
                temperature: null,
                prompt_version: null,
                tool_execution: null,
              }
            : {}),
          exclusion_status: exclusion ? 'EXCLUDED' : 'INCLUDED',
          exclusion_reason: exclusion?.reason ?? null,
          excluded_at: exclusion?.recorded_at ?? null,
          ...(category === 'results'
            ? {
                metrics_status: exclusion || impact ? 'INCOMPLETE_EXCLUDED_EVIDENCE' : 'RECORDED',
                metrics_affected_by: exclusion?.category ?? impact?.category ?? null,
              }
            : {}),
        },
      ];
    });
  return {
    participants: annotate(
      'participants',
      participants.map(({ ai_configuration: _, ...participant }) => participant),
    ),
    results: annotate('results', results),
    tlx: annotate(
      'tlx',
      forms.filter((f) => f.stage.startsWith('TLX')),
    ),
    qualitative: annotate(
      'qualitative',
      forms.filter((f) => f.stage === 'DEBRIEF'),
    ),
    events: annotate('events', events),
    turns: annotate(
      'turns',
      turns.map((turn) => ({
        ...turn,
        technical_error: turn.error_code,
        tool_call_count: tools.filter((tool) => tool.turn_id === turn.turn_id).length,
      })),
    ),
    exchanges: annotate(
      'exchanges',
      exchanges.map((exchange) => ({
        ...exchange,
        request_timestamp: exchange.started_at,
        response_timestamp: exchange.ended_at,
        token_count: tokens(exchange.usage),
        response_model: exchange.model_version,
        request_start_time: exchange.started_at,
        request_end_time: exchange.ended_at,
        ai_waiting_ms: exchange.latency_ms,
        prompt_tokens: tokens(exchange.usage, 'promptTokenCount'),
        completion_tokens: tokens(exchange.usage, 'candidatesTokenCount'),
        total_tokens: tokens(exchange.usage),
      })),
    ),
    tools: annotate('tools', tools),
    recovery: annotate('recovery', recovery),
    intervals: annotate('intervals', intervals),
    deviations: annotate('deviations', deviations),
    management_audit: await db
      .selectFrom('v2_data_management_audit')
      .selectAll()
      .orderBy('recorded_at', 'desc')
      .execute(),
    exclusions,
    studies: await db.selectFrom('v2_studies').selectAll().execute(),
  };
}
export type ResearchData = Awaited<ReturnType<typeof researchData>>;
type ExportOptions = { named?: boolean; audit?: boolean; scope?: string };
export function researchExport(data: ResearchData, name: string, options: ExportOptions = {}) {
  const plan = exportPlan(data, name, options);
  return plan && plan.selected.map(plan.row);
}
// Builds export rows one at a time, so a large export (all events) never holds every cleaned
// row, or the whole CSV, in memory at once: on shared hosting that went over the memory limit.
function exportPlan(
  data: ResearchData,
  name: string,
  { named = false, audit = false, scope = 'QA' }: ExportOptions,
) {
  const names = [
    ...new Set(data.participants.flatMap((p) => (p.participant_name ? [p.participant_name] : []))),
  ]
    .sort((a, b) => b.length - a.length)
    .map((n) => namePattern(n, 'giu'));
  // One alternation (longest name first) masks every name in a single pass per string; a pass
  // per participant name made large exports block the server for seconds.
  const anyName = names.length
    ? new RegExp(names.map((p) => `(?:${p.source})`).join('|'), 'giu')
    : null;
  const inScope = (row: { data_scope: string }) =>
    scope === 'QA' ? qaScopes.some((value) => value === row.data_scope) : row.data_scope === scope;
  const visible = (row: { data_scope: string; exclusion_status: string }) =>
    inScope(row) && (audit || row.exclusion_status !== 'EXCLUDED');
  const map = {
    participants: data.participants.filter(visible),
    trial_results: data.results.filter(visible).map((row) => ({
      ...row,
      recovery_attempts: data.recovery.filter((r) => r.trial_id === row.trial_id && visible(r)),
      review_intervals: data.intervals.filter((r) => r.trial_id === row.trial_id && visible(r)),
      technical_deviations: data.deviations.filter(
        (r) => r.session_id === row.session_id && visible(r),
      ),
    })),
    tlx: data.tlx.filter(visible),
    events: data.events.filter(visible).map((e) => ({ ...e, ...(e.content as object) })),
    chat: data.turns.filter(visible).map((t) => ({
      ...t,
      exchanges: data.exchanges.filter((e) => e.turn_id === t.turn_id && visible(e)),
      tools: data.tools.filter((e) => e.turn_id === t.turn_id && visible(e)),
    })),
    qualitative: data.qualitative.filter(visible),
    recovery: data.recovery.filter(visible),
    exclusions: data.exclusions.filter((e) =>
      data.participants.some((p) => p.participant_id === e.participant_id && inScope(p)),
    ),
    management_audit: data.management_audit,
  };
  if (!Object.hasOwn(map, name)) return null;
  if (['exclusions', 'management_audit'].includes(name) && !audit) return null;
  const clean = (value: unknown, key = ''): unknown => {
    if (
      typeof value === 'string' &&
      !/(?:_id|_hash|_checksum|_version|_status|^data_scope)$/.test(key)
    )
      return named || !anyName ? value : value.replace(anyName, '[nama disamarkan]');
    if (Array.isArray(value)) return value.map((v) => clean(v, key));
    if (value && typeof value === 'object' && !(value instanceof Date))
      return Object.fromEntries(
        Object.entries(value)
          .filter(([k]) => named || k !== 'participant_name')
          .map(([k, v]) => [k, clean(v, k)]),
      );
    return value;
  };
  const selected = map[name as keyof typeof map];
  const studyIds = new Set(data.participants.filter(inScope).map((p) => p.cohort_id));
  // Every row carries the same study configurations: clean them once and share the result.
  const studyConfigurations = clean(
    data.studies
      .filter((s) => studyIds.has(s.cohort_id))
      .map((s) => ({
        study_id: s.study_id,
        config_hash: s.config_hash,
        configuration: s.content,
      })),
    'study_configurations',
  );
  const exportedAt = new Date().toISOString();
  const build = (row: unknown) => {
    const record = row as Record<string, unknown>;
    const participant = data.participants.find((p) => p.participant_id === record.participant_id);
    const metrics =
      name === 'trial_results' && record.metrics_status === 'INCOMPLETE_EXCLUDED_EVIDENCE' && !audit
        ? Object.fromEntries(
            [
              'verified_task_success',
              'completion_time_ms',
              'first_submit_elapsed_ms',
              'time_censored',
              'primary_manual_actions',
              'agent_actions',
              'ai_waiting_ms',
              'review_observed_proxy_ms',
              'review_ai_wait_overlap_ms',
            ].map((key) => [key, null]),
          )
        : {};
    return {
      ...record,
      ...metrics,
      ...(named && participant ? { participant_name: participant.participant_name } : {}),
      export_scope: scope === 'QA' ? 'DEVELOPMENT_QA_ONLY' : scope,
      exported_at: exportedAt,
    };
  };
  const row = (value: unknown): Record<string, unknown> => ({
    ...(clean(build(value)) as Record<string, unknown>),
    study_configurations: studyConfigurations,
  });
  // The CSV header needs every column up front, in the order csv() finds them in row(): each
  // row's own columns, then study_configurations. clean() only ever drops participant_name.
  const keys = () => {
    const found = new Set<string>();
    for (const value of selected) {
      for (const key of Object.keys(build(value)))
        if (named || key !== 'participant_name') found.add(key);
      found.add('study_configurations');
    }
    return [...found];
  };
  return { selected: selected as unknown[], row, keys };
}
function csvWriter(keys: string[]) {
  // Rows may share one object (study_configurations); remember the last one per column so it
  // is serialized once without keeping every row's JSON in memory.
  const last = new Map<string, [object, string]>();
  const json = (v: object, key: string) => {
    const hit = last.get(key);
    if (hit?.[0] === v) return hit[1];
    const s = JSON.stringify(v);
    last.set(key, [v, s]);
    return s;
  };
  const cell = (v: unknown, key = '') => {
    let s = v === null || v === undefined ? '' : typeof v === 'object' ? json(v, key) : String(v);
    if (/^[=+@\-\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  return {
    header: '\uFEFF' + keys.map((k) => cell(k)).join(','),
    line: (r: Record<string, unknown>) => keys.map((k) => cell(r[k], k)).join(','),
  };
}
export function csv(rows: Record<string, unknown>[]) {
  if (!rows.length) return '\uFEFFempty\r\n';
  const { header, line } = csvWriter([...new Set(rows.flatMap(Object.keys))]);
  return [header, ...rows.map(line)].join('\r\n');
}
// The same file as csv(researchExport(...)), produced in chunks: memory stays flat and the
// server keeps answering participants between chunks.
export function researchCsv(data: ResearchData, name: string, options: ExportOptions = {}) {
  const plan = exportPlan(data, name, options);
  if (!plan) return null;
  return (async function* (): AsyncGenerator<string> {
    if (!plan.selected.length) {
      yield '\uFEFFempty\r\n';
      return;
    }
    const { header, line } = csvWriter(plan.keys());
    yield header;
    for (let i = 0; i < plan.selected.length; i += 200) {
      yield (
        '\r\n' +
        plan.selected
          .slice(i, i + 200)
          .map((r) => line(plan.row(r)))
          .join('\r\n')
      );
      await new Promise((done) => setImmediate(done));
    }
  })();
}
