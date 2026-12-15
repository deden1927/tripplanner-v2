import { randomUUID, createHash, createHmac } from 'node:crypto';
import { resolve } from 'node:path';
import { sql, type Selectable } from 'kysely';
import type { Content } from '@google/genai';
import { z } from 'zod';
import type { Database } from '../core/database/client.js';
import type { Kysely } from 'kysely';
import { SessionRuntime } from '../core/packages/session-runtime/src/runtime.js';
import { appendEvent, type Tx } from '../core/packages/session-runtime/src/audit.js';
import { canonicalSelection, commitPlan } from '../core/packages/session-runtime/src/plan-store.js';
import { checksum, FoundationError } from '../core/packages/domain/src/index.js';
import {
  PublicScenarioSchema,
  TripPlanSchema,
  type PublicScenario,
} from '../core/packages/shared-contracts/src/index.js';
import {
  Common,
  EnrollSchema,
  TlxSchema,
  QualitativeSchema,
  rawTlx,
  INSTRUMENT_VERSION,
} from '../shared/contracts.js';
import {
  PlanSelectionsSchema,
  type M3EventType,
} from '../core/packages/shared-contracts/src/runtime.js';
import { loadScenario } from '../core/packages/scenario-engine/src/index.js';
import { validatePlan } from '../core/packages/validator/src/index.js';
import { geminiProvider, privacyCheck, type Config, type Provider } from './gemini.js';
import {
  applyTool,
  groundedAnswer,
  invalidLocalSelection,
  localSelection,
  localReply,
  ollamaPrompt,
  systemPrompt,
  toolResponse,
} from './agent.js';
import {
  localDefaults,
  localProfile,
  providerError,
  resolveProfile,
  routerProfile,
  ProviderChoice,
  type StudyConfig,
} from './ai-config.js';
import { ollamaProvider, verifyLocalPin, type OllamaFetch } from './ollama.js';
import {
  jerouterProvider,
  routerModels,
  type RouterFetch,
  type RouterOptions,
} from './jerouter.js';
import { RouterSecrets } from './router-secrets.js';
import { routerOptions, routerDefaults } from '../shared/jerouter.js';
import { tripCosts } from '../core/packages/domain/src/trip-summary.js';
import { nativeTurn, boundedHistory } from './history.js';
import { namePattern } from './identity.js';
import { displayCatalog } from '../shared/catalog-display.js';
import { CloseQaSession, closedStages, qaScopes } from '../shared/management.js';
import { runtimeResources } from '../core/packages/session-runtime/src/resources.js';
import type { SessionRow, TrialRow } from '../core/database/runtime-tables.js';
const json = JSON.stringify;
const hash = (v: string) => createHash('sha256').update(v).digest('hex');
const requireValue = (v: unknown, code: string, status = 409) => {
  if (!v) throw new FoundationError(code, status);
};
export type Base = z.infer<typeof Common>;
export type Context = {
  tx: Tx;
  session: Selectable<SessionRow>;
  trial: Selectable<TrialRow>;
  now: Date;
  scenario: PublicScenario;
  plan: z.infer<typeof TripPlanSchema>;
  config: StudyConfig;
};
export class ResearchService {
  activeStudy = '';
  readonly runtime: SessionRuntime;
  readonly provider: Provider;
  enrollmentConfig: StudyConfig;
  readonly aborts = new Map<string, AbortController>();
  constructor(
    readonly db: Kysely<Database>,
    readonly root: string,
    readonly config: Config,
    provider?: Provider,
    readonly ollamaFetch: OllamaFetch = fetch,
    readonly routerFetch: RouterFetch = fetch,
    readonly routerSecrets = new RouterSecrets(
      resolve(process.env.V2_DATA_DIR ?? '.local/tripplanner-v2'),
      process.env.JEROUTER_ENCRYPTION_KEY,
    ),
  ) {
    this.runtime = new SessionRuntime(db, {
      root,
      environment: config.env.NODE_ENV,
      developmentForms: true,
    });
    this.provider = provider ?? geminiProvider(config);
    this.enrollmentConfig = config;
  }
  async initialize() {
    await this.db
      .updateTable('v2_controls')
      .set({ status: 'PAUSED', epoch: sql`epoch+1`, visible_until: null })
      .where('status', '=', 'ACTIVE')
      .execute();
    await this.db
      .updateTable('v2_ai_turns')
      .set({ status: 'PAUSED', error_code: 'SERVER_RESTART', ended_at: new Date() })
      .where('status', 'in', ['RUNNING', 'QUEUED'])
      .execute();
    const saved = await this.db
      .selectFrom('v2_ai_selection')
      .innerJoin('v2_studies', 'v2_studies.study_id', 'v2_ai_selection.study_id')
      .select(['config_hash', 'content'])
      .executeTakeFirst();
    const savedConfig = saved && resolveProfile(this.config, saved);
    if (
      saved &&
      !savedConfig &&
      ['OLLAMA', 'JEROUTER'].includes(String((saved.content as { provider?: string })?.provider))
    )
      throw new Error('AI_SAVED_PROFILE_INCOMPATIBLE');
    this.enrollmentConfig = savedConfig || this.config;
    return this.openCohort(this.enrollmentConfig);
  }
  // Cohorts that new participants may join: same AI configuration, study manifest and slot
  // design. Cohorts opened by an earlier deploy qualify; their new sessions run on current code.
  private async compatibleStudies(profile: StudyConfig) {
    const assets = await runtimeResources(
      this.root,
      (await import('../core/packages/shared-contracts/src/runtime.js')).DraftRuntimePolicy,
    );
    return this.db
      .selectFrom('v2_studies')
      .innerJoin('runtime_cohorts', 'runtime_cohorts.cohort_id', 'v2_studies.cohort_id')
      .selectAll('v2_studies')
      .where('config_hash', '=', profile.configHash)
      .where('runtime_cohorts.manifest_checksum', '=', assets.parent.checksum)
      .where('runtime_cohorts.allocation_checksum', '=', assets.allocation.allocation_checksum);
  }
  private async openCohort(profile: StudyConfig) {
    let study = await (await this.compatibleStudies(profile))
      .orderBy('v2_studies.created_at', 'desc')
      .orderBy('v2_studies.study_id', 'desc')
      .executeTakeFirst();
    if (!study) study = await this.createQaCohort(undefined, profile);
    this.activeStudy = study.study_id;
    return study;
  }
  // Each cohort holds 30 balanced slots. Enrollment fills the oldest cohort that still has a free
  // slot (a purged participant frees theirs) and opens a new cohort only when all are full, so
  // every cohort ends with 30 participants evenly spread over the A/B/C orders. The database is
  // read each time because another app process may have filled or opened cohorts meanwhile.
  private async studyWithOpenSlot() {
    const open = await (await this.compatibleStudies(this.enrollmentConfig))
      .where((eb) =>
        eb.exists(
          eb
            .selectFrom('allocation_slots as s')
            .leftJoin('assignments as a', (join) =>
              join.onRef('a.cohort_id', '=', 's.cohort_id').onRef('a.slot_id', '=', 's.slot_id'),
            )
            .select('s.slot_id')
            .whereRef('s.cohort_id', '=', 'v2_studies.cohort_id')
            .where('a.assignment_id', 'is', null),
        ),
      )
      .orderBy('v2_studies.created_at', 'asc')
      .orderBy('v2_studies.study_id', 'asc')
      .executeTakeFirst();
    const study =
      open ??
      (await this.createQaCohort(
        'Otomatis: semua slot gelombang sebelumnya terisi, pendaftaran berlanjut ke gelombang baru.',
      ));
    this.activeStudy = study.study_id;
    return study;
  }
  private async assertAiChangeAllowed() {
    const active = await this.db
      .selectFrom('v2_enrollments')
      .innerJoin('sessions', 'sessions.session_id', 'v2_enrollments.session_id')
      .select('sessions.session_id')
      .where('sessions.stage', 'not in', closedStages as SessionRow['stage'][])
      .executeTakeFirst();
    const ongoing = await this.db
      .selectFrom('v2_ai_turns')
      .select('turn_id')
      .where('status', 'in', ['QUEUED', 'RUNNING'])
      .executeTakeFirst();
    if (active || ongoing) throw new FoundationError('AI_ACTIVE_SESSIONS', 409);
  }
  private storedRouter() {
    return this.db.selectFrom('v2_jerouter_settings').selectAll().executeTakeFirst();
  }
  async routerSettings() {
    const saved = await this.storedRouter();
    return {
      options: saved ? routerOptions.parse(saved.options) : routerDefaults,
      key_configured: !!saved?.encrypted_key,
    };
  }
  async routerKey(candidate?: string, version?: string) {
    if (candidate) return candidate;
    const saved = await this.storedRouter();
    if (!saved?.encrypted_key || (version && saved.credential_version !== version))
      throw new Error('JEROUTER_KEY_MISSING');
    return this.routerSecrets.decrypt(saved.encrypted_key, saved.credential_version);
  }
  async deleteRouterKey() {
    await this.assertAiChangeAllowed();
    await this.db.updateTable('v2_jerouter_settings').set({ encrypted_key: null }).execute();
    return { key_configured: false };
  }
  async chooseProvider(
    choice: z.infer<typeof ProviderChoice>,
    settings?: { options: RouterOptions; api_key?: string },
  ) {
    await this.assertAiChangeAllowed();
    if (this.config.publicConfig.provider === 'TEST_ONLY_MOCK' && choice === 'gemini')
      throw new FoundationError('MOCK_PROVIDER_TEST_ONLY', 409);
    let profile: StudyConfig = this.config;
    let routerUpdate:
      { options: string; credential_version: string; encrypted_key: string } | undefined;
    if (choice === 'ollama')
      profile = localProfile(this.config, await verifyLocalPin(localDefaults(), this.ollamaFetch));
    if (choice === 'jerouter') {
      if (!settings) throw new FoundationError('INVALID_REQUEST', 400);
      const old = await this.storedRouter();
      const key = await this.routerKey(settings.api_key);
      const available = await routerModels(key, this.routerFetch);
      if (!available.some(({ id }) => id === settings.options.model_id))
        throw new FoundationError('JEROUTER_MODEL_MISSING', 409);
      const version = settings.api_key ? randomUUID() : old!.credential_version;
      routerUpdate = {
        options: json(settings.options),
        credential_version: version,
        encrypted_key: settings.api_key
          ? await this.routerSecrets.encrypt(key, version)
          : old!.encrypted_key!,
      };
      profile = routerProfile(this.config, settings.options, version);
    }
    const originalStudy = this.activeStudy;
    try {
      const study = await this.openCohort(profile);
      await this.db.transaction().execute(async (tx) => {
        if (routerUpdate) {
          const value = routerUpdate;
          await tx
            .insertInto('v2_jerouter_settings')
            .values(value)
            .onConflict((c) => c.column('singleton').doUpdateSet(value))
            .execute();
        }
        await tx
          .insertInto('v2_ai_selection')
          .values({ study_id: study.study_id })
          .onConflict((c) => c.column('singleton').doUpdateSet({ study_id: study.study_id }))
          .execute();
      });
      this.enrollmentConfig = profile;
      return profile.publicConfig;
    } catch (error) {
      this.activeStudy = originalStudy;
      throw error;
    }
  }
  async createQaCohort(reason?: string, profile: StudyConfig = this.enrollmentConfig) {
    const studyId = randomUUID(),
      cohort = randomUUID();
    await this.runtime.createCohort({ cohort_id: cohort, cohort_kind: 'pilot' });
    const study = await this.db.transaction().execute(async (tx) => {
      const created = await tx
        .insertInto('v2_studies')
        .values({
          study_id: studyId,
          cohort_id: cohort,
          config_hash: profile.configHash,
          content: json(profile.publicConfig),
        })
        .returningAll()
        .executeTakeFirstOrThrow();
      if (reason)
        await tx
          .insertInto('v2_data_management_audit')
          .values({
            action_id: randomUUID(),
            category: 'participants',
            disposition: 'COHORT_CREATED',
            affected_count: 30,
            reason,
          })
          .execute();
      return created;
    });
    this.activeStudy = study.study_id;
    return study;
  }
  async closeQaSession(input: z.infer<typeof CloseQaSession>) {
    const { participant_id, reason } = CloseQaSession.parse(input);
    const result = await this.db.transaction().execute(async (tx) => {
      const session = await tx
        .selectFrom('sessions')
        .innerJoin('v2_enrollments as enrollment', 'enrollment.session_id', 'sessions.session_id')
        .innerJoin(
          'participants as participant',
          'participant.participant_id',
          'sessions.participant_id',
        )
        .innerJoin('runtime_cohorts as cohort', 'cohort.cohort_id', 'sessions.cohort_id')
        .selectAll('sessions')
        .where('enrollment.participant_id', '=', participant_id)
        .where('participant.synthetic', '=', true)
        .where('cohort.synthetic', '=', true)
        .where('cohort.cohort_kind', '=', 'pilot')
        .where('enrollment.data_scope', 'in', qaScopes)
        .forUpdate('sessions')
        .executeTakeFirst();
      if (!session) throw new FoundationError('QA_SESSION_NOT_FOUND', 404);
      if (closedStages.includes(session.stage))
        return { session_id: session.session_id, stage: session.stage, closed: false, turns: [] };
      const closed = await this.runtime.abortLockedSession(tx, session, reason, {
        administrativeQa: true,
      });
      const turns = await tx
        .updateTable('v2_ai_turns')
        .set({ status: 'CANCELLED', error_code: reason, ended_at: sql`clock_timestamp()` })
        .where('session_id', '=', session.session_id)
        .where('status', 'in', ['RUNNING', 'QUEUED'])
        .returning('turn_id')
        .execute();
      await tx
        .updateTable('v2_recovery')
        .set({ status: 'ENDED', ended_at: sql`least(clock_timestamp(), deadline_at)` })
        .where(
          'trial_id',
          'in',
          tx.selectFrom('trials').select('trial_id').where('session_id', '=', session.session_id),
        )
        .where('status', '=', 'ACTIVE')
        .execute();
      return { ...closed, closed: true, turns };
    });
    for (const turn of result.turns) this.aborts.get(turn.turn_id)?.abort('QA_SESSION_CLOSED');
    return { session_id: result.session_id, stage: result.stage, closed: result.closed };
  }
  async enroll(input: unknown) {
    const { participant_name, ...v } = EnrollSchema.parse(input);
    // Stable command identity makes an interrupted registration recover the same QA assignment.
    const salt =
      process.env.QA_PROXY_SECRET ??
      process.env.HOSTING_SECRET ??
      (this.config.env.NODE_ENV === 'test' ? 'AUTOMATED_QA_ENROLLMENT_SALT' : null);
    requireValue(salt, 'LOCAL_ENROLLMENT_SECRET_REQUIRED', 503);
    const bytes = createHmac('sha256', salt!)
      .update('v2-enrollment:' + v.command_id)
      .digest()
      .subarray(0, 16);
    bytes[6] = (bytes[6]! & 15) | 64;
    bytes[8] = (bytes[8]! & 63) | 128;
    const hex = bytes.toString('hex');
    const id = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    const previous = await this.db
      .selectFrom('v2_enrollments')
      .select('study_id')
      .where('participant_id', '=', id)
      .executeTakeFirst();
    let study = previous
      ? await this.db
          .selectFrom('v2_studies')
          .selectAll()
          .where('study_id', '=', previous.study_id)
          .executeTakeFirstOrThrow()
      : await this.studyWithOpenSlot();
    let assigned: Awaited<ReturnType<SessionRuntime['assignSynthetic']>>;
    for (let attempt = 0; ; attempt++) {
      try {
        assigned = await this.runtime.assignSynthetic(study.cohort_id, id);
        break;
      } catch (error) {
        const full =
          error instanceof FoundationError && error.code === 'ALLOCATION_POOL_EXHAUSTED';
        if (!full || previous || attempt >= 2) throw error;
        study = await this.studyWithOpenSlot();
      }
    }
    const credential = await this.runtime.issueCredential(assigned.session_id);
    await this.db.transaction().execute(async (tx) => {
      await tx
        .insertInto('v2_enrollments')
        .values({
          participant_id: id,
          session_id: assigned.session_id,
          study_id: study.study_id,
          participant_code: 'QA-' + id.slice(0, 8).toUpperCase(),
          consented_at: new Date(),
          tutorial_completed: true,
          baseline: json(v),
          data_scope:
            this.config.publicConfig.provider === 'TEST_ONLY_MOCK'
              ? 'AUTOMATED_QA'
              : 'DEVELOPMENT_QA',
        })
        .onConflict((oc) => oc.column('participant_id').doNothing())
        .execute();
      await tx
        .insertInto('v2_participant_identity')
        .values({ participant_id: id, participant_name })
        .onConflict((oc) => oc.column('participant_id').doNothing())
        .execute();
    });
    await this.runtime.command(credential.token, {
      command_id: randomUUID(),
      client_id: v.client_id,
      writer_epoch: null,
      expected_session_revision: 0,
      action: 'ACQUIRE_WRITER',
    });
    const artifacts = [
      { stage: 'CONSENT', accepted: true },
      { stage: 'SCREENING', eligible: true },
      { stage: 'BASELINE', response_hash: checksum({ ai_experience: v.ai_experience }) },
      { stage: 'TUTORIAL', completed_modes: ['A', 'B', 'C'] },
      { stage: 'COMPREHENSION_CHECK', passed: true },
    ];
    for (const a of artifacts) {
      const state = await this.runtime.getState(credential.token, v.client_id);
      if (state.stage !== a.stage) continue;
      const receipt = await this.runtime.formArtifact(
        credential.token,
        {
          command_id: randomUUID(),
          client_id: v.client_id,
          writer_epoch: state.writer_epoch,
          expected_session_revision: state.stage_revision,
          artifact: { ...a, instrument_version: 'onboarding-draft-v2-1' },
        },
        async () => {},
      );
      requireValue(receipt.ok, 'ONBOARDING_FAILED');
    }
    return { token: credential.token };
  }
  async scenario(tx: Tx, trial: Selectable<TrialRow>) {
    const row = await tx
      .selectFrom('scenario_packs')
      .selectAll()
      .where('checksum', '=', trial.scenario_checksum)
      .executeTakeFirstOrThrow();
    const { private: _, ...publicPart } = row.content as { private: unknown };
    return displayCatalog(PublicScenarioSchema.parse(publicPart));
  }
  async pinned(token: string, diagnostic = false) {
    const study = await this.db
      .selectFrom('session_credentials')
      .innerJoin('v2_enrollments', 'v2_enrollments.session_id', 'session_credentials.session_id')
      .innerJoin('v2_studies', 'v2_studies.study_id', 'v2_enrollments.study_id')
      .select(['v2_studies.config_hash', 'v2_studies.content', 'v2_enrollments.session_id'])
      .where('session_credentials.token_hash', '=', hash(token))
      .where('session_credentials.revoked_at', 'is', null)
      .executeTakeFirst();
    requireValue(study, 'UNAUTHORIZED', 401);
    if (!study) throw new Error('UNAUTHORIZED');
    const profile = resolveProfile(this.config, study);
    if (!profile) {
      await this.runtime.operatorHold(study.session_id, 'AI_CONFIGURATION_CHANGED');
      if (!diagnostic) throw new FoundationError('CONFIG_VERSION_MISMATCH', 423);
    }
    return { ...study, profile };
  }
  async context<T>(
    token: string,
    base: Base,
    trialId: string,
    fn: (c: Context) => Promise<T>,
    running = true,
  ) {
    Common.parse(base);
    z.uuid().parse(trialId);
    return this.db.transaction().execute(async (tx) => {
      const credential = await tx
        .selectFrom('session_credentials')
        .selectAll()
        .where('token_hash', '=', hash(token))
        .executeTakeFirst();
      requireValue(
        credential && credential.kind === 'HUMAN' && !credential.revoked_at,
        'UNAUTHORIZED',
        401,
      );
      if (!credential) throw new Error('UNAUTHORIZED');
      const session = await tx
        .selectFrom('sessions')
        .selectAll()
        .where('session_id', '=', credential.session_id)
        .forUpdate()
        .executeTakeFirstOrThrow();
      const trial = await tx
        .selectFrom('trials')
        .selectAll()
        .where('trial_id', '=', trialId)
        .where('session_id', '=', session.session_id)
        .forUpdate()
        .executeTakeFirst();
      requireValue(trial, 'TRIAL_NOT_FOUND', 404);
      if (!trial) throw new Error('TRIAL_NOT_FOUND');
      const now = (
        await sql<{
          now: Date;
        }>`select date_trunc('milliseconds',clock_timestamp()) as now`.execute(tx)
      ).rows[0]!.now;
      requireValue(credential.expires_at > now, 'UNAUTHORIZED', 401);
      requireValue(
        session.lease_client_id === base.client_id &&
          session.writer_epoch === base.writer_epoch &&
          session.lease_expires_at &&
          session.lease_expires_at > now,
        'WRITER_LEASE_INVALID',
        423,
      );
      requireValue(
        session.stage_revision === base.expected_session_revision,
        'STALE_SESSION_REVISION',
      );
      requireValue(!session.technical_hold, 'TECHNICAL_HOLD_ACTIVE', 423);
      const cohort = await tx
        .selectFrom('runtime_cohorts')
        .select('policy')
        .where('cohort_id', '=', session.cohort_id)
        .executeTakeFirstOrThrow();
      const resources = await runtimeResources(this.root, cohort.policy);
      requireValue(
        resources.runtimeManifest.checksum === session.runtime_manifest_checksum,
        'RUNTIME_VERSION_INCOMPATIBLE',
        423,
      );
      const study = await tx
        .selectFrom('v2_studies')
        .innerJoin('v2_enrollments', 'v2_enrollments.study_id', 'v2_studies.study_id')
        .select(['config_hash', 'content'])
        .where('v2_enrollments.session_id', '=', session.session_id)
        .executeTakeFirstOrThrow();
      const config = resolveProfile(this.config, study);
      if (!config) throw new FoundationError('CONFIG_VERSION_MISMATCH', 423);
      if (running)
        requireValue(
          trial.status === 'RUNNING' && trial.deadline_at && trial.deadline_at >= now,
          'TRIAL_NOT_RUNNING',
        );
      const revision = await tx
        .selectFrom('plan_revisions')
        .selectAll()
        .where('trial_id', '=', trialId)
        .where('revision', '=', trial.current_revision ?? -1)
        .executeTakeFirstOrThrow();
      requireValue(checksum(revision.content) === revision.state_hash, 'STATE_HASH_MISMATCH');
      return fn({
        tx,
        session,
        trial,
        now,
        scenario: await this.scenario(tx, trial),
        plan: TripPlanSchema.parse(revision.content),
        config,
      });
    });
  }
  async event(
    c: Context,
    type: M3EventType,
    details: Record<string, unknown>,
    actor: 'human' | 'agent' | 'system' = 'human',
    command: string | null = null,
  ) {
    return appendEvent(c.tx, c.session, c.trial, type, { details }, c.now, actor, command);
  }
  async state(token: string, client: string) {
    const pinned = await this.pinned(token, true);
    const state = await this.runtime.getState(token, client);
    const id = state.current_trial_id;
    let extra: Record<string, unknown> = {};
    if (id) {
      extra = await this.db.transaction().execute(async (tx) => {
        const trial = await tx
          .selectFrom('trials')
          .selectAll()
          .where('trial_id', '=', id)
          .executeTakeFirstOrThrow();
        const scenario = await this.scenario(tx, trial);
        const first = await tx
          .selectFrom('submissions')
          .innerJoin(
            'validator_reports',
            'validator_reports.submission_id',
            'submissions.submission_id',
          )
          .select([
            'submissions.snapshot',
            'submissions.verified_task_success',
            'submissions.closure_kind',
            'submissions.admitted_at',
            'validator_reports.content as report',
          ])
          .where('submissions.trial_id', '=', id)
          .executeTakeFirst();
        const recovery = await tx
          .selectFrom('v2_recovery')
          .selectAll()
          .where('trial_id', '=', id)
          .executeTakeFirst();
        const control = await tx
          .selectFrom('v2_controls')
          .selectAll()
          .where('trial_id', '=', id)
          .executeTakeFirst();
        const turns = await tx
          .selectFrom('v2_ai_turns')
          .select([
            'turn_id',
            'message',
            'status',
            'response',
            'error_code',
            'started_at',
            'ended_at',
          ])
          .where('trial_id', '=', id)
          .orderBy('started_at')
          .execute();
        const proposals = await tx
          .selectFrom('v2_proposals')
          .leftJoin(
            'v2_proposal_decisions',
            'v2_proposal_decisions.proposal_id',
            'v2_proposals.proposal_id',
          )
          .select([
            'v2_proposals.proposal_id',
            'v2_proposals.base_revision',
            'v2_proposals.selections',
            'v2_proposals.tool_name',
            'v2_proposals.args',
            'v2_proposal_decisions.decision',
          ])
          .where('v2_proposals.trial_id', '=', id)
          .execute();
        const activity = await tx
          .selectFrom('v2_tool_receipts')
          .select(['tool_name', 'content', 'revision', 'recorded_at'])
          .where(
            'turn_id',
            'in',
            tx.selectFrom('v2_ai_turns').select('turn_id').where('trial_id', '=', id),
          )
          .where('actor', '=', 'AGENT')
          .orderBy('recorded_at', 'desc')
          .limit(20)
          .execute();
        return {
          scenario,
          first: first ?? null,
          recovery: recovery ?? null,
          control: control ?? null,
          turns,
          proposals,
          activity,
        };
      });
    }
    return {
      ...state,
      trials: state.trials.filter((t) => t.phase === 'core'),
      ...extra,
      configuration: pinned.content as typeof this.config.publicConfig,
      gemini_configured: !!this.config.env.GEMINI_API_KEY,
    };
  }
  async command(token: string, input: unknown) {
    if ((input as { action?: string })?.action !== 'WITHDRAW') await this.pinned(token);
    const receipt = await this.runtime.command(token, input);
    if (receipt.ok && (input as { action: string }).action === 'START_TRIAL') {
      const trialId = (input as { trial_id: string }).trial_id;
      await this.db
        .insertInto('v2_controls')
        .values({
          trial_id: trialId,
          status: 'PAUSED',
          client_id: null,
          writer_epoch: null,
          document_id: null,
          visible_until: null,
          active_turn_id: null,
        })
        .onConflict((oc) => oc.column('trial_id').doNothing())
        .execute();
    }
    return receipt;
  }
  async control(
    token: string,
    base: Base,
    id: string,
    action: 'PAUSE' | 'RESUME' | 'TAKEOVER',
    documentId: string,
  ) {
    z.uuid().parse(documentId);
    const result = await this.context(token, base, id, async (c) => {
      requireValue(c.trial.mode === 'C', 'MODE_C_REQUIRED');
      const prior = await c.tx
        .selectFrom('v2_controls')
        .selectAll()
        .where('trial_id', '=', id)
        .executeTakeFirstOrThrow();
      requireValue(action !== 'RESUME' || prior.status !== 'TAKEN_OVER', 'TAKEOVER_PERMANENT');
      const status =
        action === 'RESUME' ? 'ACTIVE' : action === 'TAKEOVER' ? 'TAKEN_OVER' : 'PAUSED';
      await c.tx
        .updateTable('v2_controls')
        .set({
          status,
          epoch: prior.epoch + 1,
          client_id: base.client_id,
          writer_epoch: base.writer_epoch,
          document_id: documentId,
          visible_until: status === 'ACTIVE' ? new Date(c.now.getTime() + 6000) : null,
        })
        .where('trial_id', '=', id)
        .execute();
      await c.tx
        .updateTable('v2_ai_turns')
        .set({ status: 'PAUSED', ended_at: c.now, error_code: 'AUTHORITY_REVOKED' })
        .where('trial_id', '=', id)
        .where('status', 'in', ['QUEUED', 'RUNNING'])
        .execute();
      await appendEvent(
        c.tx,
        c.session,
        c.trial,
        action,
        { authority_epoch: prior.epoch + 1, reason: 'PARTICIPANT_CONTROL' },
        c.now,
        'human',
        base.command_id,
      );
      return { ok: true, status };
    });
    const turns = await this.db
      .selectFrom('v2_ai_turns')
      .select('turn_id')
      .where('trial_id', '=', id)
      .execute();
    for (const turn of turns) {
      this.aborts.get(turn.turn_id)?.abort();
    }
    return result;
  }
  async heartbeat(token: string, base: Base, id: string, documentId: string, visible: boolean) {
    return this.context(token, base, id, async (c) => {
      const control = await c.tx
        .selectFrom('v2_controls')
        .selectAll()
        .where('trial_id', '=', id)
        .executeTakeFirst();
      if (
        control?.status === 'ACTIVE' &&
        control.document_id === documentId &&
        control.writer_epoch === base.writer_epoch
      ) {
        if (!visible || !control.visible_until || control.visible_until < c.now) {
          await c.tx
            .updateTable('v2_controls')
            .set({ status: 'PAUSED', epoch: control.epoch + 1, visible_until: null })
            .where('trial_id', '=', id)
            .execute();
          await appendEvent(
            c.tx,
            c.session,
            c.trial,
            'PAUSE',
            {
              authority_epoch: control.epoch + 1,
              reason: visible ? 'VISIBILITY_LEASE_EXPIRED' : 'BACKGROUND',
            },
            c.now,
            'system',
            null,
          );
        } else
          await c.tx
            .updateTable('v2_controls')
            .set({ visible_until: new Date(c.now.getTime() + 6000) })
            .where('trial_id', '=', id)
            .execute();
      }
      return { ok: true };
    });
  }
  async expireVisibility() {
    const candidates = await this.db
      .selectFrom('v2_controls')
      .innerJoin('trials', 'trials.trial_id', 'v2_controls.trial_id')
      .select(['trials.session_id', 'trials.trial_id'])
      .where('v2_controls.status', '=', 'ACTIVE')
      .execute();
    for (const candidate of candidates)
      await this.db.transaction().execute(async (tx) => {
        const session = await tx
          .selectFrom('sessions')
          .selectAll()
          .where('session_id', '=', candidate.session_id)
          .forUpdate()
          .executeTakeFirstOrThrow();
        const trial = await tx
          .selectFrom('trials')
          .selectAll()
          .where('trial_id', '=', candidate.trial_id)
          .forUpdate()
          .executeTakeFirstOrThrow();
        const control = await tx
          .selectFrom('v2_controls')
          .selectAll()
          .where('trial_id', '=', trial.trial_id)
          .executeTakeFirstOrThrow();
        const now = (await sql<{ now: Date }>`select clock_timestamp() as now`.execute(tx)).rows[0]!
          .now;
        if (control.status !== 'ACTIVE' || (control.visible_until && control.visible_until > now))
          return;
        await tx
          .updateTable('v2_controls')
          .set({ status: 'PAUSED', epoch: control.epoch + 1, visible_until: null })
          .where('trial_id', '=', trial.trial_id)
          .execute();
        await tx
          .updateTable('v2_ai_turns')
          .set({ status: 'PAUSED', ended_at: now, error_code: 'AUTHORITY_REVOKED' })
          .where('trial_id', '=', trial.trial_id)
          .where('status', 'in', ['RUNNING', 'QUEUED'])
          .execute();
        await appendEvent(
          tx,
          session,
          trial,
          'PAUSE',
          { authority_epoch: control.epoch + 1, reason: 'VISIBILITY_LEASE_EXPIRED' },
          now,
          'system',
          null,
        );
      });
  }
  async chat(token: string, base: Base, id: string, message: string) {
    z.string().trim().min(1).max(3000).parse(message);
    privacyCheck(message);
    const turn = await this.context(token, base, id, async (c) => {
      requireValue(c.trial.mode !== 'A', 'AI_DISABLED_IN_MANUAL', 403);
      if (c.config.publicConfig.provider === 'JEROUTER') {
        const geminiKey = c.config.env.GEMINI_API_KEY;
        if (
          /\b\d{9,18}\b|\b(?:AIza[\w-]{20,}|sk-[\w-]{16,})\b/i.test(message) ||
          (geminiKey && message.includes(geminiKey))
        )
          throw new FoundationError('PERSONAL_DATA_BLOCKED', 400);
      }
      const prior = await c.tx
        .selectFrom('v2_ai_turns')
        .selectAll()
        .where('session_id', '=', c.session.session_id)
        .where('command_id', '=', base.command_id)
        .executeTakeFirst();
      const bodyHash = checksum({ message, id });
      if (prior) {
        requireValue(prior.body_hash === bodyHash, 'COMMAND_ID_REUSE');
        return prior;
      }
      const identities = await c.tx
        .selectFrom('v2_participant_identity')
        .select('participant_name')
        .execute();
      if (
        identities.some(({ participant_name }) =>
          namePattern(participant_name).test(message.normalize('NFC')),
        )
      )
        throw new FoundationError('PERSONAL_DATA_BLOCKED', 400);
      const busy = await c.tx
        .selectFrom('v2_ai_turns')
        .select('turn_id')
        .where('trial_id', '=', id)
        .where('status', 'in', ['QUEUED', 'RUNNING'])
        .executeTakeFirst();
      requireValue(!busy, 'AI_TURN_IN_PROGRESS', 429);
      const recent = await c.tx
        .selectFrom('v2_ai_turns')
        .select('turn_id')
        .where('trial_id', '=', id)
        .where('started_at', '>', new Date(c.now.getTime() - 60000))
        .execute();
      requireValue(recent.length < 6, 'LOCAL_RATE_LIMIT', 429);
      const control = await c.tx
        .selectFrom('v2_controls')
        .selectAll()
        .where('trial_id', '=', id)
        .executeTakeFirstOrThrow();
      if (c.trial.mode === 'C')
        requireValue(
          control.status === 'ACTIVE' && control.visible_until && control.visible_until > c.now,
          'RESUME_AGENT_FIRST',
        );
      const row = await c.tx
        .insertInto('v2_ai_turns')
        .values({
          turn_id: randomUUID(),
          trial_id: id,
          session_id: c.session.session_id,
          command_id: base.command_id,
          body_hash: bodyHash,
          message,
          status: 'QUEUED',
          epoch: control.epoch,
          config_hash: c.config.configHash,
          response: '{}',
          error_code: null,
          started_at: c.now,
          ended_at: null,
        })
        .returningAll()
        .executeTakeFirstOrThrow();
      await this.event(
        c,
        'AI_CHAT_SENT',
        { turn_id: row.turn_id, message },
        'human',
        base.command_id,
      );
      return row;
    });
    if (turn.status === 'QUEUED') void this.runTurn(token, base, turn.turn_id).catch(() => {});
    return { ok: true, turn_id: turn.turn_id };
  }
  async runTurn(token: string, base: Base, turnId: string) {
    const turn = await this.db
      .selectFrom('v2_ai_turns')
      .selectAll()
      .where('turn_id', '=', turnId)
      .executeTakeFirstOrThrow();
    const abort = new AbortController();
    this.aborts.set(turnId, abort);
    const pinned = await this.pinned(token).catch(() => null);
    const config = pinned?.profile ?? this.config;
    const local = config.publicConfig.provider === 'OLLAMA' ? config.publicConfig : undefined;
    const router = config.publicConfig.provider === 'JEROUTER' ? config.publicConfig : undefined;
    const compact = Boolean(local || router);
    const provider: Provider = router
      ? {
          generate: async (...args) => {
            const key = await this.routerKey(undefined, router.credential_version);
            if (JSON.stringify(args[0]).includes(key)) throw new Error('PERSONAL_DATA_BLOCKED');
            const { model_id, temperature, max_output_tokens, timeout_ms } = router;
            return jerouterProvider(
              key,
              { model_id, temperature, max_output_tokens, timeout_ms },
              this.routerFetch,
            ).generate(...args);
          },
        }
      : local
        ? ollamaProvider(local, this.ollamaFetch)
        : this.provider;
    const safeError = (error: unknown) => providerError(config, error);
    const timer = setTimeout(() => abort.abort(), config.publicConfig.agent_run_ms);
    let tools = 0;
    let localActionRejected = false;
    try {
      requireValue(pinned?.profile?.configHash === turn.config_hash, 'CONFIG_VERSION_MISMATCH');
      const initial = await this.context(token, base, turn.trial_id, async (c) => {
        await c.tx
          .updateTable('v2_ai_turns')
          .set({ status: 'RUNNING' })
          .where('turn_id', '=', turnId)
          .where('status', '=', 'QUEUED')
          .execute();
        const history = await c.tx
          .selectFrom('v2_ai_turns')
          .select(['turn_id', 'message'])
          .where('trial_id', '=', turn.trial_id)
          .where('status', '=', 'COMPLETED')
          .orderBy('started_at', 'desc')
          .limit(config.publicConfig.history_max_turns)
          .execute();
        const native: Content[][] = [];
        const identities = await c.tx
          .selectFrom('v2_participant_identity')
          .select('participant_name')
          .execute();
        const patterns = identities.map(({ participant_name }) => namePattern(participant_name));
        const containsName = (value: string) =>
          patterns.some((pattern) => pattern.test(value.normalize('NFC')));
        requireValue(!containsName(turn.message), 'PERSONAL_DATA_BLOCKED', 400);
        for (const item of history.reverse()) {
          if (containsName(item.message)) continue;
          const exchanges = await c.tx
            .selectFrom('v2_ai_exchanges')
            .select(['round', 'status', 'response_content'])
            .where('turn_id', '=', item.turn_id)
            .orderBy('round')
            .execute();
          const receipts = await c.tx
            .selectFrom('v2_tool_receipts')
            .select(['call_id', 'body_hash', 'content', 'status'])
            .where('turn_id', '=', item.turn_id)
            .execute();
          const transcript = nativeTurn(item.message, exchanges, receipts);
          if (!containsName(JSON.stringify(transcript))) native.push(transcript);
        }
        await this.event(c, 'AGENT_START', { turn_id: turnId }, 'system');
        return {
          scenario: c.scenario,
          plan: c.plan,
          mode: c.trial.mode,
          history: boundedHistory(native, config.publicConfig.history_max_chars),
        };
      });
      const contents: Content[] = initial.history;
      contents.push({ role: 'user', parts: [{ text: turn.message }] });
      const prompt = compact
        ? ollamaPrompt(initial.mode, initial.scenario, initial.plan)
        : systemPrompt(initial.mode, initial.scenario, initial.plan);
      for (let round = 0; round < config.publicConfig.agent_round_limit; round++) {
        if (abort.signal.reason === 'QA_SESSION_CLOSED') return;
        const started = new Date();
        const signal = AbortSignal.any([
          abort.signal,
          AbortSignal.timeout(config.publicConfig.timeout_ms),
        ]);
        const result = await provider.generate(contents, prompt, signal).catch(async (error) => {
          if (abort.signal.reason === 'QA_SESSION_CLOSED') throw error;
          const ended = new Date();
          await this.db
            .insertInto('v2_ai_exchanges')
            .values({
              exchange_id: randomUUID(),
              turn_id: turnId,
              round,
              model_id: config.publicConfig.model_id,
              model_version: null,
              prompt_version: config.publicConfig.prompt_version,
              sdk_version: config.publicConfig.sdk_version,
              config_hash: config.configHash,
              request_content: json(contents),
              response_content: json({ error_code: safeError(error) }),
              usage: '{}',
              status: 'FAILED',
              started_at: started,
              ended_at: ended,
              latency_ms: ended.getTime() - started.getTime(),
            })
            .execute();
          throw error;
        });
        if (abort.signal.reason === 'QA_SESSION_CLOSED') return;
        const ended = new Date();
        await this.db
          .insertInto('v2_ai_exchanges')
          .values({
            exchange_id: randomUUID(),
            turn_id: turnId,
            round,
            model_id: config.publicConfig.model_id,
            model_version: result.modelVersion,
            prompt_version: config.publicConfig.prompt_version,
            sdk_version: config.publicConfig.sdk_version,
            config_hash: config.configHash,
            request_content: json(contents),
            response_content: json(result.content),
            usage: json(result.usage),
            status: 'RECEIVED',
            started_at: started,
            ended_at: ended,
            latency_ms: ended.getTime() - started.getTime(),
          })
          .execute();
        contents.push(result.content);
        const calls =
          result.content.parts?.flatMap((p) => (p.functionCall ? [p.functionCall] : [])) ?? [];
        requireValue(calls.length > 0, 'GROUNDING_REJECTED');
        let answer: unknown = null;
        const responseParts: NonNullable<Content['parts']> = [];
        for (let index = 0; index < calls.length; index++) {
          const call = calls[index]!;
          if (++tools > config.publicConfig.agent_tool_limit) throw new Error('AGENT_LIMIT');
          const name = call.name ?? '',
            callId = call.id ?? `${round}-${index}`;
          const toolStarted = performance.now();
          const output = await this.context(token, base, turn.trial_id, async (c) => {
            const active = await c.tx
              .selectFrom('v2_ai_turns')
              .selectAll()
              .where('turn_id', '=', turnId)
              .executeTakeFirstOrThrow();
            requireValue(active.status === 'RUNNING', 'AUTHORITY_REVOKED');
            const control = await c.tx
              .selectFrom('v2_controls')
              .selectAll()
              .where('trial_id', '=', turn.trial_id)
              .executeTakeFirstOrThrow();
            if (c.trial.mode === 'C')
              requireValue(
                control.epoch === turn.epoch &&
                  control.status === 'ACTIVE' &&
                  control.visible_until &&
                  control.visible_until > c.now &&
                  control.writer_epoch === base.writer_epoch,
                'AUTHORITY_REVOKED',
              );
            const bodyHash = checksum({ name, args: call.args ?? {} }),
              receipt = await c.tx
                .selectFrom('v2_tool_receipts')
                .selectAll()
                .where('turn_id', '=', turnId)
                .where('call_id', '=', callId)
                .executeTakeFirst();
            if (receipt) {
              requireValue(receipt.body_hash === bodyHash, 'TOOL_CALL_ID_CONFLICT');
              return receipt.content;
            }
            let output: unknown;
            let receiptStatus = 'SUCCESS';
            let actor: 'AGENT' | 'SYSTEM' = 'SYSTEM';
            let revision = c.plan.revision;
            if (name === 'respond_to_participant') {
              if (compact) {
                const reply = localReply(call.args, c.scenario);
                output = reply.output;
                if (reply.accepted) answer = output;
                else receiptStatus = 'REJECTED';
              } else {
                output = groundedAnswer(call.args, c.scenario);
                answer = output;
              }
            } else if (name === 'get_scenario') {
              z.strictObject({}).parse(call.args ?? {});
              output = c.scenario;
            } else if (name === 'get_current_plan') {
              z.strictObject({}).parse(call.args ?? {});
              output = c.plan;
            } else if (
              [
                'list_transport_options',
                'list_hotels',
                'list_activities',
                'list_food_options',
              ].includes(name)
            ) {
              z.strictObject({}).parse(call.args ?? {});
              const key = (
                {
                  list_transport_options: 'transport',
                  list_hotels: 'accommodations',
                  list_activities: 'activities',
                  list_food_options: 'meals',
                } as const
              )[name as 'list_hotels'];
              output = c.scenario.catalog[key];
            } else {
              const selections =
                compact && name === 'update_itinerary'
                  ? localSelection(call.args, c.plan, c.scenario)
                  : applyTool(name, call.args, c.plan, c.scenario);
              if (!selections) {
                output = invalidLocalSelection;
                receiptStatus = 'REJECTED';
                localActionRejected = true;
              } else if (c.trial.mode === 'B') {
                localActionRejected = false;
                canonicalSelection(c.scenario, c.trial, c.plan.revision, selections);
                const proposal = randomUUID();
                await c.tx
                  .insertInto('v2_proposals')
                  .values({
                    proposal_id: proposal,
                    trial_id: turn.trial_id,
                    turn_id: turnId,
                    base_revision: c.plan.revision,
                    tool_name: name,
                    args: json(call.args),
                    selections: json(selections),
                    created_at: c.now,
                  })
                  .execute();
                output = {
                  status: 'PROPOSED_ONLY',
                  proposal_id: proposal,
                  ...(compact ? { costs: tripCosts(c.scenario, selections) } : {}),
                };
                await this.event(c, 'AI_RECOMMEND', { proposal_id: proposal, tool: name }, 'agent');
              } else {
                localActionRejected = false;
                const committed = await commitPlan(
                  c.tx,
                  c.trial,
                  c.scenario,
                  selections,
                  'AGENT',
                  randomUUID(),
                  c.now,
                );
                revision = committed.plan.revision;
                actor = 'AGENT';
                await appendEvent(
                  c.tx,
                  c.session,
                  c.trial,
                  'AI_ACTION_EXECUTED',
                  {
                    recommendation_id: bodyHash,
                    policy_key: config.configHash,
                    policy_version: config.publicConfig.tool_version,
                    revision,
                    authority_epoch: turn.epoch,
                  },
                  c.now,
                  'agent',
                  null,
                  committed.prior_hash,
                  committed.hash,
                );
                output = {
                  status: 'COMMITTED',
                  revision,
                  selections,
                  ...(compact ? { costs: tripCosts(c.scenario, selections) } : {}),
                };
              }
            }
            await c.tx
              .insertInto('v2_tool_receipts')
              .values({
                turn_id: turnId,
                call_id: callId,
                tool_name: name,
                body_hash: bodyHash,
                args: json(call.args ?? {}),
                content: json(output),
                status: receiptStatus,
                actor,
                revision,
                recorded_at: c.now,
                execution_ms: Math.round(performance.now() - toolStarted),
              })
              .execute();
            await this.event(
              c,
              'AGENT_TOOL_CALL',
              { turn_id: turnId, call_id: callId, tool_name: name, revision },
              'agent',
            );
            return output;
          });
          responseParts.push(...toolResponse(name, callId, output).parts!);
        }
        if (responseParts.length) contents.push({ role: 'user', parts: responseParts });
        if (answer && !localActionRejected) {
          await this.context(token, base, turn.trial_id, async (c) => {
            await c.tx
              .updateTable('v2_ai_turns')
              .set({ status: 'COMPLETED', response: json(answer), ended_at: c.now })
              .where('turn_id', '=', turnId)
              .where('status', '=', 'RUNNING')
              .execute();
            await c.tx
              .updateTable('trials')
              .set({ ai_service_status: 'OK' })
              .where('trial_id', '=', turn.trial_id)
              .execute();
            await this.event(c, 'AI_CHAT_RESPONSE', { turn_id: turnId, response: answer }, 'agent');
          });
          return;
        }
      }
      throw new Error('AGENT_LIMIT');
    } catch (error) {
      if (abort.signal.reason === 'QA_SESSION_CLOSED') return;
      const code = safeError(error);
      await this.db.transaction().execute(async (tx) => {
        const session = await tx
          .selectFrom('sessions')
          .selectAll()
          .where('session_id', '=', turn.session_id)
          .forUpdate()
          .executeTakeFirstOrThrow();
        const trial = await tx
          .selectFrom('trials')
          .selectAll()
          .where('trial_id', '=', turn.trial_id)
          .forUpdate()
          .executeTakeFirstOrThrow();
        await tx
          .updateTable('v2_ai_turns')
          .set({ status: 'FAILED', error_code: code, ended_at: new Date() })
          .where('turn_id', '=', turnId)
          .where('status', 'in', ['RUNNING', 'QUEUED'])
          .execute();
        if (trial.status === 'RUNNING' && code !== 'AUTHORITY_REVOKED') {
          await tx
            .updateTable('trials')
            .set({ ai_service_status: 'FAILED' })
            .where('trial_id', '=', trial.trial_id)
            .execute();
          await tx
            .insertInto('technical_deviations')
            .values({
              deviation_id: randomUUID(),
              session_id: session.session_id,
              trial_id: trial.trial_id,
              code,
              severity: 'MAJOR',
              content: json({ provider: config.publicConfig.provider, turn_id: turnId }),
              recorded_at: new Date(),
            })
            .execute();
        }
      });
    } finally {
      clearTimeout(timer);
      this.aborts.delete(turnId);
    }
  }
  async decide(token: string, base: Base, id: string, proposalId: string, accept: boolean) {
    return this.context(token, base, id, async (c) => {
      requireValue(c.trial.mode === 'B', 'MODE_B_REQUIRED');
      const p = await c.tx
        .selectFrom('v2_proposals')
        .selectAll()
        .where('proposal_id', '=', proposalId)
        .where('trial_id', '=', id)
        .executeTakeFirstOrThrow();
      const old = await c.tx
        .selectFrom('v2_proposal_decisions')
        .selectAll()
        .where('proposal_id', '=', proposalId)
        .executeTakeFirst();
      if (old) {
        requireValue(old.decision === (accept ? 'ACCEPT' : 'REJECT'), 'PROPOSAL_ALREADY_DECIDED');
        return { ok: true };
      }
      requireValue(p.base_revision === c.plan.revision || !accept, 'PROPOSAL_STALE');
      let revision = c.plan.revision;
      if (accept) {
        const commit = await commitPlan(
          c.tx,
          c.trial,
          c.scenario,
          PlanSelectionsSchema.parse(p.selections),
          'HUMAN',
          base.command_id,
          c.now,
        );
        revision = commit.plan.revision;
      }
      await c.tx
        .insertInto('v2_proposal_decisions')
        .values({
          proposal_id: proposalId,
          command_id: base.command_id,
          decision: accept ? 'ACCEPT' : 'REJECT',
          revision,
          recorded_at: c.now,
        })
        .execute();
      await appendEvent(
        c.tx,
        c.session,
        c.trial,
        accept ? 'HUMAN_ACCEPT' : 'HUMAN_REJECT',
        {
          recommendation_id: checksum(proposalId),
          policy_key: c.config.configHash,
          policy_version: c.config.publicConfig.tool_version,
          revision,
        },
        c.now,
        'human',
        base.command_id,
      );
      return { ok: true };
    });
  }
  async recovery(
    token: string,
    base: Base,
    id: string,
    action: 'START' | 'SKIP' | 'SUBMIT' | 'END',
    selections?: unknown,
  ) {
    return this.context(
      token,
      base,
      id,
      async (c) => {
        requireValue(c.session.stage === `TLX_${c.trial.period}`, 'RECOVERY_STAGE_INVALID');
        let row = await c.tx
          .selectFrom('v2_recovery')
          .selectAll()
          .where('trial_id', '=', id)
          .executeTakeFirst();
        if (!row) {
          requireValue(action === 'START' || action === 'SKIP', 'RECOVERY_NOT_STARTED');
          row = await c.tx
            .insertInto('v2_recovery')
            .values({
              trial_id: id,
              status: action === 'SKIP' ? 'SKIPPED' : 'ACTIVE',
              revision: 0,
              selections: json(PlanSelectionsSchema.strip().parse(c.plan)),
              started_at: c.now,
              ended_at: action === 'SKIP' ? c.now : null,
              deadline_at: new Date(c.now.getTime() + this.config.publicConfig.recovery_limit_ms),
              attempts: 0,
              last_report: '{}',
            })
            .returningAll()
            .executeTakeFirstOrThrow();
          await this.event(
            c,
            action === 'SKIP' ? 'RECOVERY_END' : 'RECOVERY_START',
            { status: row.status },
            'human',
            base.command_id,
          );
          return { ok: true };
        }
        if (row.status !== 'ACTIVE') return { ok: true };
        if (action === 'END' || c.now > row.deadline_at) {
          await c.tx
            .updateTable('v2_recovery')
            .set({ status: 'ENDED', ended_at: c.now })
            .where('trial_id', '=', id)
            .execute();
          await this.event(
            c,
            'RECOVERY_END',
            { reason: action === 'END' ? 'HUMAN' : 'DEADLINE' },
            'human',
            base.command_id,
          );
          return { ok: true };
        }
        requireValue(
          action === 'SUBMIT' && row.attempts < this.config.publicConfig.recovery_attempt_limit,
          'RECOVERY_LIMIT',
        );
        const old = await c.tx
          .selectFrom('v2_recovery_attempts')
          .select('attempt_id')
          .where('command_id', '=', base.command_id)
          .executeTakeFirst();
        if (old) return { ok: true };
        const s = PlanSelectionsSchema.parse(selections),
          plan = canonicalSelection(c.scenario, c.trial, c.plan.revision + row.attempts, s);
        const packRow = await c.tx
          .selectFrom('scenario_packs')
          .selectAll()
          .where('checksum', '=', c.trial.scenario_checksum)
          .executeTakeFirstOrThrow();
        const pack = loadScenario(
          { content: packRow.content, checksum: packRow.checksum },
          { environment: this.config.env.NODE_ENV },
        );
        const report = validatePlan(pack, plan, { evaluated_at: c.now.toISOString() });
        await c.tx
          .insertInto('v2_recovery_attempts')
          .values({
            attempt_id: randomUUID(),
            trial_id: id,
            attempt: row.attempts + 1,
            snapshot: json(plan),
            state_hash: checksum(plan),
            report: json(report),
            started_at: row.started_at,
            submitted_at: c.now,
            elapsed_ms: c.now.getTime() - row.started_at.getTime(),
            command_id: base.command_id,
          })
          .execute();
        const ended = row.attempts + 1 >= this.config.publicConfig.recovery_attempt_limit;
        await c.tx
          .updateTable('v2_recovery')
          .set({
            selections: json(s),
            revision: row.revision + 1,
            attempts: row.attempts + 1,
            last_report: json(report),
            ...(ended ? { status: 'ENDED', ended_at: c.now } : {}),
          })
          .where('trial_id', '=', id)
          .execute();
        await this.event(
          c,
          'VALIDATION_RESULT',
          { scope: 'RECOVERY', report },
          'system',
          base.command_id,
        );
        if (ended) await this.event(c, 'RECOVERY_END', { reason: 'ATTEMPT_LIMIT' }, 'system');
        return { ok: true };
      },
      false,
    );
  }
  async form(token: string, base: Base, stage: string, id: string | null, input: unknown) {
    await this.pinned(token);
    const value = stage === 'DEBRIEF' ? QualitativeSchema.parse(input) : TlxSchema.parse(input);
    const responseHash = checksum(value);
    return this.runtime.formArtifact(
      token,
      {
        ...base,
        artifact:
          stage === 'DEBRIEF'
            ? {
                stage,
                disclosure_delivered: true,
                response_status: value.status,
                instrument_version: INSTRUMENT_VERSION,
              }
            : {
                stage,
                trial_id: id,
                response_status: value.status,
                response_hash: value.status === 'COMPLETE' ? responseHash : null,
                instrument_version: INSTRUMENT_VERSION,
              },
      },
      async (tx, session, now) => {
        if (id) {
          const recovery = await tx
            .selectFrom('v2_recovery')
            .selectAll()
            .where('trial_id', '=', id)
            .executeTakeFirst();
          requireValue(recovery && recovery.status !== 'ACTIVE', 'RECOVERY_BEFORE_TLX_REQUIRED');
        }
        await tx
          .insertInto('v2_forms')
          .values({
            response_id: randomUUID(),
            session_id: session.session_id,
            participant_id: session.participant_id,
            trial_id: id,
            stage,
            instrument_version: INSTRUMENT_VERSION,
            answers: json({ ...value, tlx_scope: this.config.publicConfig.tlx_scope }),
            raw_tlx:
              'answers' in value && value.status === 'COMPLETE' && !Array.isArray(value.answers)
                ? rawTlx(value.answers!)
                : null,
            response_status: value.status,
            response_hash: responseHash,
            recorded_at: now,
          })
          .execute();
        const trial = id
          ? await tx
              .selectFrom('trials')
              .selectAll()
              .where('trial_id', '=', id)
              .executeTakeFirstOrThrow()
          : null;
        await appendEvent(
          tx,
          session,
          trial,
          stage === 'DEBRIEF' ? 'TASK_COMPLETE' : 'TLX_SUBMITTED',
          {
            details: {
              response_hash: responseHash,
              status: value.status,
              scope: this.config.publicConfig.tlx_scope,
            },
          },
          now,
          'human',
          base.command_id,
        );
        if (stage === 'DEBRIEF')
          await tx
            .updateTable('trials')
            .set({
              missing_reason: 'NOT_IN_CORE_VARIANT',
              terminal_reason: 'NOT_IN_CORE_VARIANT',
            })
            .where('session_id', '=', session.session_id)
            .where('phase', '=', 'probe')
            .where('status', '=', 'PLANNED')
            .execute();
      },
    );
  }
  async observe(
    token: string,
    base: Base,
    id: string,
    input: {
      document_id: string;
      kind: 'REVIEW' | 'OPTION';
      entity_id: string | null;
      visible: boolean;
      open: boolean;
    },
  ) {
    z.uuid().parse(input.document_id);
    return this.context(token, base, id, async (c) => {
      const prior = await c.tx
        .selectFrom('v2_observations')
        .selectAll()
        .where('trial_id', '=', id)
        .where('ended_at', 'is', null)
        .executeTakeFirst();
      if (prior) {
        const same =
          prior.document_id === input.document_id &&
          prior.kind === input.kind &&
          prior.entity_id === input.entity_id;
        const gap = c.now.getTime() - prior.last_seen_at.getTime();
        if (same && input.visible && input.open && gap <= 5000) {
          await c.tx
            .updateTable('v2_observations')
            .set({ last_seen_at: c.now })
            .where('interval_id', '=', prior.interval_id)
            .execute();
          return { ok: true };
        }
        const end = new Date(Math.min(c.now.getTime(), prior.last_seen_at.getTime() + 5000));
        await c.tx
          .updateTable('v2_observations')
          .set({
            ended_at: end,
            server_duration_ms: end.getTime() - prior.started_at.getTime(),
            quality: gap > 5000 ? 'GAP_CAPPED' : input.visible ? 'OBSERVED_PROXY' : 'BACKGROUND',
          })
          .where('interval_id', '=', prior.interval_id)
          .execute();
        await this.event(
          c,
          prior.kind === 'REVIEW' ? 'REVIEW_CLOSE' : 'OPTION_DETAILS_CLOSE',
          { interval_id: prior.interval_id, quality: gap > 5000 ? 'GAP_CAPPED' : 'OBSERVED_PROXY' },
          'system',
        );
      }
      if (input.visible && input.open) {
        const interval = randomUUID();
        await c.tx
          .insertInto('v2_observations')
          .values({
            interval_id: interval,
            trial_id: id,
            document_id: input.document_id,
            kind: input.kind,
            entity_id: input.entity_id,
            started_at: c.now,
            last_seen_at: c.now,
            ended_at: null,
            quality: 'OBSERVED_PROXY',
            server_duration_ms: null,
          })
          .execute();
        await this.event(
          c,
          input.kind === 'REVIEW' ? 'REVIEW_OPEN' : 'OPTION_DETAILS_OPEN',
          { interval_id: interval, entity_id: input.entity_id },
          'human',
        );
      }
      return { ok: true };
    });
  }
}
