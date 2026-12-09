import { createHash, randomUUID } from 'node:crypto';
import { sql, type Kysely, type Selectable } from 'kysely';
import type { Database } from '../../../database/client.js';
import type { SessionRow, TrialRow } from '../../../database/runtime-tables.js';
import { checksum, FoundationError } from '../../domain/src/index.js';
import {
  TripPlanSchema,
  PublicScenarioSchema,
  type PublicScenario,
} from '../../shared-contracts/src/index.js';
import { DraftRuntimePolicy } from '../../shared-contracts/src/runtime.js';
import {
  LOCAL_POLICY_VERSION,
  LocalPolicyConfig,
  TreatmentCommandSchema,
} from '../../shared-contracts/src/treatments.js';
import { loadScenario } from '../../scenario-engine/src/index.js';
import { SessionRuntime, withinDeadline, type RuntimeOptions } from './runtime.js';
import { appendEvent, type Tx } from './audit.js';
import { localProposal } from './local-policy.js';
import { commitPlan } from './plan-store.js';
import { runtimeResources } from './resources.js';
function ensure(value: unknown, code: string, status = 409): asserts value {
  if (!value) throw new FoundationError(code, status);
}
const hash = (value: string) => createHash('sha256').update(value).digest('hex');
type S = Selectable<SessionRow>;
type T = Selectable<TrialRow>;
export class LocalTreatments {
  readonly runtime: SessionRuntime;
  constructor(
    readonly db: Kysely<Database>,
    readonly options: RuntimeOptions,
  ) {
    ensure(
      options.environment === 'test' && process.env.NODE_ENV === 'test',
      'QA_TEST_ENV_REQUIRED',
      403,
    );
    this.runtime = new SessionRuntime(db, { ...options, localTreatments: true });
  }
  async assertReady() {
    const marker = await this.db.selectFrom('m4_qa_environment').selectAll().execute();
    ensure(
      marker.length === 1 && marker[0]!.scope === 'LOCAL_SYNTHETIC_QA_ONLY',
      'ISOLATED_QA_DATABASE_REQUIRED',
      503,
    );
  }
  private async now(tx: Tx) {
    return this.options.testClock
      ? new Date(this.options.testClock())
      : (
          await sql<{
            now: Date;
          }>`select date_trunc('milliseconds',clock_timestamp()) as now`.execute(tx)
        ).rows[0]!.now;
  }
  private async auth(tx: Tx, token: string) {
    ensure(/^[A-Za-z0-9_-]{43}$/.test(token), 'SESSION_UNAUTHORIZED', 401);
    const credential = await tx
      .selectFrom('session_credentials')
      .selectAll()
      .where('token_hash', '=', hash(token))
      .executeTakeFirst();
    ensure(credential && !credential.revoked_at, 'SESSION_UNAUTHORIZED', 401);
    const session = await tx
      .selectFrom('sessions')
      .selectAll()
      .where('session_id', '=', credential.session_id)
      .forUpdate()
      .executeTakeFirstOrThrow();
    ensure(
      await tx
        .selectFrom('m4_demo_sessions')
        .select('session_id')
        .where('session_id', '=', session.session_id)
        .executeTakeFirst(),
      'QA_SESSION_REQUIRED',
      403,
    );
    return { session, credential };
  }
  async launch(mode: 'A' | 'B' | 'C', scenario: 'S1' | 'S2' | 'S3', clientId: string) {
    await this.assertReady();
    const cohortId = randomUUID();
    await this.runtime.createCohort({
      cohort_id: cohortId,
      cohort_kind: 'pilot',
      policy: { ...DraftRuntimePolicy, writer_lease_ms: 15000 },
    });
    // Choose an already assigned synthetic fixture; never edit the N30 schedule or a real assignment.
    for (let i = 0; i < 30; i++) {
      const assigned = await this.runtime.assignSynthetic(cohortId);
      const trial = await this.db
        .selectFrom('trials')
        .selectAll()
        .where('session_id', '=', assigned.session_id)
        .where('phase', '=', 'core')
        .where('period', '=', 1)
        .executeTakeFirstOrThrow();
      if (trial.mode !== mode || trial.scenario_id !== scenario) continue;
      await this.db
        .insertInto('m4_demo_sessions')
        .values({
          session_id: assigned.session_id,
          label: 'SYNTHETIC QA — NOT RESEARCH DATA',
          requested_mode: mode,
          requested_scenario: scenario,
        })
        .execute();
      const issued = await this.runtime.issueCredential(assigned.session_id);
      let s = await this.runtime.getState(issued.token, clientId);
      const common = () => ({
        command_id: randomUUID(),
        client_id: clientId,
        writer_epoch: s.writer_epoch!,
        expected_session_revision: s.stage_revision,
      });
      await this.runtime.command(issued.token, {
        ...common(),
        writer_epoch: null,
        action: 'ACQUIRE_WRITER',
      });
      s = await this.runtime.getState(issued.token, clientId);
      const instrument_version = 'M4_TEST_SIMULATION_ONLY';
      const artifacts = [
        { stage: 'CONSENT', accepted: true, instrument_version },
        { stage: 'SCREENING', eligible: true, instrument_version },
        { stage: 'BASELINE', response_hash: checksum({ synthetic: true }), instrument_version },
        { stage: 'TUTORIAL', completed_modes: ['A', 'B', 'C'], instrument_version },
        { stage: 'COMPREHENSION_CHECK', passed: true, instrument_version },
      ];
      for (const artifact of artifacts) {
        await this.runtime.testOnlyArtifact(issued.token, { ...common(), artifact });
        s = await this.runtime.getState(issued.token, clientId);
      }
      await this.db
        .insertInto('m4_agent_controls')
        .values({
          trial_id: trial.trial_id,
          status: 'PAUSED',
          document_id: null,
          client_id: null,
          writer_epoch: null,
          visible_until: null,
          next_action_at: null,
        })
        .execute();
      return { ...issued, trial_id: trial.trial_id, assignment: assigned.assignment };
    }
    throw new FoundationError('SYNTHETIC_FIXTURE_NOT_FOUND', 503);
  }
  async sessionId(token: string) {
    return this.db.transaction().execute(async (tx) => {
      const { session, credential } = await this.auth(tx, token);
      ensure(
        credential.expires_at.getTime() > (await this.now(tx)).getTime(),
        'SESSION_CREDENTIAL_EXPIRED',
        401,
      );
      return session.session_id;
    });
  }
  async state(token: string, clientId: string) {
    await this.sessionId(token);
    const s = await this.runtime.getState(token, clientId);
    const control = s.current_trial_id
      ? await this.db
          .selectFrom('m4_agent_controls')
          .selectAll()
          .where('trial_id', '=', s.current_trial_id)
          .executeTakeFirst()
      : null;
    return {
      ...s,
      label: 'SYNTHETIC QA — NOT RESEARCH DATA',
      policy: LocalPolicyConfig,
      agent_control: control ?? null,
    };
  }
  private async facts(tx: Tx, trial: T): Promise<PublicScenario> {
    const row = await tx
      .selectFrom('scenario_packs')
      .selectAll()
      .where('checksum', '=', trial.scenario_checksum)
      .executeTakeFirstOrThrow();
    const loaded = loadScenario(
      { content: row.content, checksum: row.checksum },
      { environment: 'test', expectedScenarioVersion: trial.scenario_version },
    );
    return PublicScenarioSchema.strip().parse(loaded.content);
  }
  async catalog(token: string, clientId: string) {
    const s = await this.state(token, clientId),
      trial = s.trials.find((t) => t.trial_id === s.current_trial_id);
    ensure(trial && trial.started_at, 'CATALOG_LOCKED_UNTIL_START', 403);
    return this.db.transaction().execute(async (tx) => {
      const row = await tx
        .selectFrom('trials')
        .selectAll()
        .where('trial_id', '=', trial.trial_id)
        .executeTakeFirstOrThrow();
      return { content: await this.facts(tx, row), scenario_checksum: row.scenario_checksum };
    });
  }
  private async proposalFor(tx: Tx, trial: T) {
    ensure(trial.current_revision !== null, 'TRIAL_NOT_STARTED');
    const revision = await tx
      .selectFrom('plan_revisions')
      .selectAll()
      .where('trial_id', '=', trial.trial_id)
      .where('revision', '=', trial.current_revision)
      .executeTakeFirstOrThrow();
    ensure(
      checksum(revision.content) === revision.state_hash,
      'COMMITTED_STATE_HASH_MISMATCH',
      503,
    );
    const p = TripPlanSchema.parse(revision.content),
      scenario = await this.facts(tx, trial);
    const decisions = await tx
      .selectFrom('m4_recommendation_decisions')
      .select('recommendation_id')
      .where('trial_id', '=', trial.trial_id)
      .where('decision', '=', 'REJECTED')
      .execute();
    const { transport, accommodations, meals, activities, acknowledged_fee_ids } = p;
    return {
      proposal: localProposal(
        scenario,
        trial.scenario_checksum,
        { transport, accommodations, meals, activities, acknowledged_fee_ids },
        decisions.map((d) => d.recommendation_id),
      ),
      scenario,
      revision,
      available_at: new Date(revision.created_at.getTime() + LocalPolicyConfig.nominal_latency_ms),
    };
  }
  async proposal(token: string, clientId: string) {
    const state = await this.state(token, clientId);
    const t = state.trials.find((t) => t.trial_id === state.current_trial_id);
    ensure(
      t?.mode === 'B' && t.phase === 'core' && t.status === 'RUNNING',
      'RECOMMENDATION_MODE_FORBIDDEN',
      403,
    );
    return this.db.transaction().execute(async (tx) => {
      const trial = await tx
          .selectFrom('trials')
          .selectAll()
          .where('trial_id', '=', t.trial_id)
          .executeTakeFirstOrThrow(),
        p = await this.proposalFor(tx, trial),
        now = await this.now(tx);
      return now < p.available_at
        ? { pending: true, available_at: p.available_at.toISOString(), proposal: null }
        : { pending: false, available_at: p.available_at.toISOString(), proposal: p.proposal };
    });
  }
  async baseCommand(token: string, input: unknown) {
    await this.sessionId(token);
    return this.runtime.command(token, input);
  }
  async command(token: string, input: unknown) {
    const parsed = TreatmentCommandSchema.safeParse(input);
    ensure(parsed.success, 'TREATMENT_COMMAND_INVALID', 400);
    const command = parsed.data;
    await this.state(token, command.client_id); // lazy timeout and manifest hold, before acquiring our locks
    const receipt = await this.db.transaction().execute(async (tx) => {
      const { session, credential } = await this.auth(tx, token);
      const trial = await tx
        .selectFrom('trials')
        .selectAll()
        .where('trial_id', '=', command.trial_id)
        .where('session_id', '=', session.session_id)
        .forUpdate()
        .executeTakeFirst();
      const now = await this.now(tx);
      ensure(
        credential.kind === 'HUMAN' && credential.expires_at > now,
        'HUMAN_CREDENTIAL_REQUIRED',
        403,
      );
      const bodyHash = checksum({ command, principal_kind: credential.kind });
      const old = await tx
        .selectFrom('command_receipts')
        .selectAll()
        .where('session_id', '=', session.session_id)
        .where('command_id', '=', command.command_id)
        .executeTakeFirst();
      if (old) {
        if (old.body_hash === bodyHash) return old.content as Record<string, unknown>;
        await appendEvent(
          tx,
          session,
          null,
          'COMMAND_CONFLICT',
          { original_body_hash: old.body_hash, reused_body_hash: bodyHash },
          now,
          'system',
          command.command_id,
        );
        return { ok: false, error_code: 'COMMAND_ID_REUSE_CONFLICT' };
      }
      const finish = async (value: Record<string, unknown>) => {
        const receipt: Record<string, unknown> = {
          ...value,
          command_id: command.command_id,
          session_id: session.session_id,
          server_time_utc: now.toISOString(),
        };
        await tx
          .insertInto('command_receipts')
          .values({
            session_id: session.session_id,
            command_id: command.command_id,
            body_hash: bodyHash,
            content: JSON.stringify(receipt),
            recorded_at: now,
          })
          .execute();
        return receipt;
      };
      const reject = async (code: string) => {
        await appendEvent(
          tx,
          session,
          null,
          'COMMAND_REJECTED',
          { reason: code },
          now,
          'system',
          command.command_id,
        );
        return finish({ ok: false, error_code: code });
      };
      if (!trial) return reject('TRIAL_NOT_ASSIGNED');
      if (
        session.stage_revision !== command.expected_session_revision ||
        trial.status !== 'RUNNING'
      )
        return reject('SESSION_OR_TRIAL_STALE');
      if (session.technical_hold) return reject('TECHNICAL_HOLD_ACTIVE');
      if (
        session.lease_client_id !== command.client_id ||
        session.writer_epoch !== command.writer_epoch ||
        !session.lease_expires_at ||
        session.lease_expires_at <= now
      )
        return reject('WRITER_LEASE_INVALID');
      const cohort = await tx
        .selectFrom('runtime_cohorts')
        .selectAll()
        .where('cohort_id', '=', session.cohort_id)
        .executeTakeFirstOrThrow();
      if (!trial.deadline_at || !withinDeadline(now, trial.deadline_at, cohort.policy))
        return reject('TRIAL_TIMED_OUT');
      if (session.last_server_at && now < session.last_server_at)
        return reject('SERVER_CLOCK_UNCERTAIN');
      if (
        (await runtimeResources(this.options.root, cohort.policy, true)).runtimeManifest
          .checksum !== session.runtime_manifest_checksum
      )
        return reject('RUNTIME_VERSION_INCOMPATIBLE');
      if (trial.phase !== 'core' || trial.ai_policy_version !== LOCAL_POLICY_VERSION)
        return reject('TREATMENT_SCOPE_FORBIDDEN');
      if (
        ['HUMAN_ACCEPT', 'HUMAN_REJECT', 'AI_SUGGESTION_SHOWN', 'RESUME'].includes(
          command.action,
        ) &&
        trial.current_revision !== command.expected_revision
      )
        return reject('STALE_PLAN_REVISION');
      await tx
        .updateTable('sessions')
        .set({ last_server_at: now })
        .where('session_id', '=', session.session_id)
        .execute();
      if ('recommendation_id' in command) {
        if (trial.mode !== 'B') return reject('RECOMMENDATION_MODE_FORBIDDEN');
        const p = await this.proposalFor(tx, trial);
        if (!p.proposal || p.proposal.recommendation_id !== command.recommendation_id)
          return reject('RECOMMENDATION_STALE');
        if (now < p.available_at) return reject('PROPOSAL_NOT_READY');
        const decision =
          command.action === 'HUMAN_ACCEPT'
            ? 'ACCEPTED'
            : command.action === 'HUMAN_REJECT'
              ? 'REJECTED'
              : 'SHOWN';
        const added = await tx
          .insertInto('m4_recommendation_decisions')
          .values({
            decision_id: randomUUID(),
            trial_id: trial.trial_id,
            recommendation_id: command.recommendation_id,
            policy_key: p.proposal.policy_key,
            decision,
            command_id: command.command_id,
            recorded_at: now,
          })
          .onConflict((oc) => oc.columns(['trial_id', 'recommendation_id', 'decision']).doNothing())
          .returning('decision_id')
          .executeTakeFirst();
        let revision = trial.current_revision!,
          stateHash = p.revision.state_hash;
        if (command.action === 'HUMAN_ACCEPT') {
          const saved = await commitPlan(
            tx,
            trial,
            p.scenario,
            p.proposal.selections,
            'HUMAN',
            command.command_id,
            now,
          );
          revision = saved.plan.revision;
          stateHash = saved.hash;
        }
        if (added)
          await appendEvent(
            tx,
            session,
            trial,
            command.action,
            {
              recommendation_id: command.recommendation_id,
              policy_key: p.proposal.policy_key,
              policy_version: LOCAL_POLICY_VERSION,
              revision,
            },
            now,
            'human',
            command.command_id,
            p.revision.state_hash,
            stateHash,
          );
        return finish({ ok: true, revision, state_hash: stateHash, decision });
      }
      if (trial.mode !== 'C') return reject('AGENT_MODE_FORBIDDEN');
      const control = await tx
        .selectFrom('m4_agent_controls')
        .selectAll()
        .where('trial_id', '=', trial.trial_id)
        .forUpdate()
        .executeTakeFirstOrThrow();
      if (command.action === 'HEARTBEAT') {
        if (
          control.status !== 'ACTIVE' ||
          control.document_id !== command.document_id ||
          control.client_id !== command.client_id ||
          control.writer_epoch !== command.writer_epoch ||
          !control.visible_until ||
          control.visible_until <= now
        )
          return reject('AGENT_EXPLICIT_RESUME_REQUIRED');
        await tx
          .updateTable('m4_agent_controls')
          .set({ visible_until: new Date(now.getTime() + LocalPolicyConfig.visibility_lease_ms) })
          .where('trial_id', '=', trial.trial_id)
          .execute();
        return finish({ ok: true, status: 'ACTIVE', authority_epoch: control.authority_epoch });
      }
      if (command.action === 'RESUME' && control.status === 'TAKEN_OVER')
        return reject('TAKEOVER_IS_PERMANENT');
      if (command.action === 'RECOVER' && control.status !== 'ACTIVE')
        return finish({
          ok: true,
          status: control.status,
          authority_epoch: control.authority_epoch,
        });
      const status =
        command.action === 'RESUME'
          ? 'ACTIVE'
          : command.action === 'TAKEOVER'
            ? 'TAKEN_OVER'
            : control.status === 'TAKEN_OVER'
              ? 'TAKEN_OVER'
              : 'PAUSED';
      const epoch = control.authority_epoch + 1;
      await tx
        .updateTable('m4_agent_controls')
        .set({
          status,
          authority_epoch: epoch,
          document_id: command.document_id,
          client_id: command.client_id,
          writer_epoch: command.writer_epoch,
          visible_until:
            status === 'ACTIVE'
              ? new Date(now.getTime() + LocalPolicyConfig.visibility_lease_ms)
              : null,
          next_action_at:
            status === 'ACTIVE'
              ? new Date(now.getTime() + LocalPolicyConfig.nominal_latency_ms)
              : null,
        })
        .where('trial_id', '=', trial.trial_id)
        .execute();
      await tx
        .updateTable('trials')
        .set({ agent_status: status, scheduling_allowed: status === 'ACTIVE' })
        .where('trial_id', '=', trial.trial_id)
        .execute();
      const revision = await tx
        .selectFrom('plan_revisions')
        .select('state_hash')
        .where('trial_id', '=', trial.trial_id)
        .where('revision', '=', trial.current_revision!)
        .executeTakeFirstOrThrow();
      await appendEvent(
        tx,
        session,
        trial,
        command.action === 'RECOVER' ? 'PAUSE' : command.action,
        {
          authority_epoch: epoch,
          reason: command.action === 'RECOVER' ? 'DOCUMENT_RECONCILIATION' : 'HUMAN_CONTROL',
        },
        now,
        'human',
        command.command_id,
        revision.state_hash,
        revision.state_hash,
      );
      return finish({ ok: true, status, authority_epoch: epoch, revision: trial.current_revision });
    });
    if (!receipt.ok) throw new FoundationError(String(receipt.error_code), 409);
    return receipt;
  }
  private async pause(tx: Tx, session: S, trial: T, epoch: number, now: Date, reason: string) {
    await tx
      .updateTable('m4_agent_controls')
      .set({
        status: 'PAUSED',
        authority_epoch: epoch + 1,
        visible_until: null,
        next_action_at: null,
      })
      .where('trial_id', '=', trial.trial_id)
      .execute();
    await tx
      .updateTable('trials')
      .set({ agent_status: 'PAUSED', scheduling_allowed: false })
      .where('trial_id', '=', trial.trial_id)
      .execute();
    const revision = await tx
      .selectFrom('plan_revisions')
      .select('state_hash')
      .where('trial_id', '=', trial.trial_id)
      .where('revision', '=', trial.current_revision!)
      .executeTakeFirstOrThrow();
    await appendEvent(
      tx,
      session,
      trial,
      'PAUSE',
      { authority_epoch: epoch + 1, reason },
      now,
      'system',
      null,
      revision.state_hash,
      revision.state_hash,
    );
  }
  async tick(restart = false) {
    await this.runtime.expireDueTrials();
    const candidates = await this.db
      .selectFrom('m4_agent_controls as c')
      .innerJoin('trials as t', 't.trial_id', 'c.trial_id')
      .select(['t.session_id', 't.trial_id'])
      .where('c.status', '=', 'ACTIVE')
      .where('t.status', '=', 'RUNNING')
      .execute();
    let executed = 0;
    for (const c of candidates) {
      if (
        await this.db.transaction().execute(async (tx) => {
          const session = await tx
            .selectFrom('sessions')
            .selectAll()
            .where('session_id', '=', c.session_id)
            .forUpdate()
            .executeTakeFirstOrThrow();
          const trial = await tx
            .selectFrom('trials')
            .selectAll()
            .where('trial_id', '=', c.trial_id)
            .forUpdate()
            .executeTakeFirstOrThrow();
          const control = await tx
            .selectFrom('m4_agent_controls')
            .selectAll()
            .where('trial_id', '=', trial.trial_id)
            .forUpdate()
            .executeTakeFirstOrThrow();
          if (trial.status !== 'RUNNING' || control.status !== 'ACTIVE') return false;
          const now = await this.now(tx),
            cohort = await tx
              .selectFrom('runtime_cohorts')
              .selectAll()
              .where('cohort_id', '=', session.cohort_id)
              .executeTakeFirstOrThrow();
          if (!trial.deadline_at || !withinDeadline(now, trial.deadline_at, cohort.policy))
            return false;
          if (
            restart ||
            session.technical_hold ||
            !control.visible_until ||
            control.visible_until <= now ||
            !session.lease_expires_at ||
            session.lease_expires_at <= now ||
            session.lease_client_id !== control.client_id ||
            session.writer_epoch !== control.writer_epoch ||
            (session.last_server_at && now < session.last_server_at)
          ) {
            await this.pause(
              tx,
              session,
              trial,
              control.authority_epoch,
              now,
              restart ? 'SERVER_RESTART' : 'VISIBILITY_OR_WRITER_CONTEXT_LOST',
            );
            return false;
          }
          if (
            (await runtimeResources(this.options.root, cohort.policy, true)).runtimeManifest
              .checksum !== session.runtime_manifest_checksum
          ) {
            await this.pause(
              tx,
              session,
              trial,
              control.authority_epoch,
              now,
              'RUNTIME_VERSION_INCOMPATIBLE',
            );
            return false;
          }
          if (!control.next_action_at || now < control.next_action_at) return false;
          const p = await this.proposalFor(tx, trial);
          if (!p.proposal) {
            await this.pause(
              tx,
              session,
              trial,
              control.authority_epoch,
              now,
              'POLICY_NO_FURTHER_ACTION',
            );
            return false;
          }
          const commandId = randomUUID(),
            saved = await commitPlan(
              tx,
              trial,
              p.scenario,
              p.proposal.selections,
              'AGENT',
              commandId,
              now,
              this.options.testFault,
            );
          await appendEvent(
            tx,
            session,
            trial,
            'AI_ACTION_EXECUTED',
            {
              recommendation_id: p.proposal.recommendation_id,
              policy_key: p.proposal.policy_key,
              policy_version: LOCAL_POLICY_VERSION,
              revision: saved.plan.revision,
              authority_epoch: control.authority_epoch,
            },
            now,
            'agent',
            commandId,
            saved.prior_hash,
            saved.hash,
          );
          await tx
            .updateTable('sessions')
            .set({ last_server_at: now })
            .where('session_id', '=', session.session_id)
            .execute();
          await tx
            .updateTable('m4_agent_controls')
            .set({ next_action_at: new Date(now.getTime() + LocalPolicyConfig.nominal_latency_ms) })
            .where('trial_id', '=', trial.trial_id)
            .execute();
          return true;
        })
      )
        executed++;
    }
    return executed;
  }
  async feed(token: string, clientId: string) {
    const s = await this.state(token, clientId);
    if (!s.current_trial_id) return [];
    const events = await this.db
      .selectFrom('domain_events')
      .select(['event_id', 'event_type', 'event_sequence', 'timestamp_utc', 'content'])
      .where('session_id', '=', s.session_id)
      .where('trial_id', '=', s.current_trial_id)
      .orderBy('event_sequence', 'desc')
      .limit(50)
      .execute();
    return events.reverse().map((e) => ({
      event_id: e.event_id,
      event_type: e.event_type,
      event_sequence: Number(e.event_sequence),
      timestamp_utc: e.timestamp_utc.toISOString(),
      actor_type: (e.content as { actor_type: string }).actor_type,
    }));
  }
  async result(token: string, clientId: string) {
    const s = await this.state(token, clientId);
    ensure(s.current_trial_id, 'NO_CLOSED_TRIAL');
    const trial = s.trials.find((t) => t.trial_id === s.current_trial_id)!;
    ensure(
      ['SUBMITTED', 'TIMED_OUT', 'TECHNICALLY_ABORTED'].includes(trial.status),
      'RESULT_LOCKED_UNTIL_CLOSURE',
      403,
    );
    const closure = await this.db
        .selectFrom('submissions')
        .selectAll()
        .where('trial_id', '=', trial.trial_id)
        .executeTakeFirstOrThrow(),
      report = await this.db
        .selectFrom('validator_reports')
        .selectAll()
        .where('trial_id', '=', trial.trial_id)
        .executeTakeFirstOrThrow();
    return { label: 'SYNTHETIC QA — NOT RESEARCH DATA', closure, validator_report: report.content };
  }
}
