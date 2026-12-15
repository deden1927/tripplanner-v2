import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { sql, type Kysely, type Selectable } from 'kysely';
import { z } from 'zod';
import type { Database } from '../../../database/client.js';
import type {
  SessionRow as SessionTable,
  TrialRow as TrialTable,
  PlanRevisionRow as RevisionTable,
} from '../../../database/runtime-tables.js';
type SessionRow = Selectable<SessionTable>;
type TrialRow = Selectable<TrialTable>;
type PlanRevisionRow = Selectable<RevisionTable>;
import { checksum, FoundationError } from '../../domain/src/index.js';
import {
  TripPlanSchema,
  PublicScenarioSchema,
  ResearchConfigurationSchema,
} from '../../shared-contracts/src/index.js';
import {
  ArtifactSchema,
  DraftRuntimePolicy,
  RuntimeCommandSchema,
  RuntimePolicySchema,
  type RuntimeCommand,
  type RuntimePolicy,
  type Stage,
  type StageArtifact,
} from '../../shared-contracts/src/runtime.js';
import { loadScenario } from '../../scenario-engine/src/index.js';
import { validatePlan, VALIDATOR_VERSION } from '../../validator/src/index.js';
import { PROBE_TEMPLATES, permuteSlots } from './allocation.js';
import { runtimeResources } from './resources.js';
import { appendEvent, type Tx } from './audit.js';
import { commitPlan } from './plan-store.js';
import { LOCAL_POLICY_VERSION } from '../../shared-contracts/src/treatments.js';

export interface RuntimeOptions {
  environment: 'development' | 'test' | 'production';
  root: string;
  localTreatments?: boolean;
  developmentForms?: boolean;
  testClock?: () => Date;
  testFault?: (point: string) => void;
}
export type RuntimeReceipt = Record<string, unknown> & {
  ok: boolean;
  command_id: string;
  session_id: string;
};
type InternalCommand =
  | RuntimeCommand
  | {
      action: 'TEST_ARTIFACT';
      command_id: string;
      client_id: string;
      writer_epoch: string | null;
      expected_session_revision: number;
      artifact: StageArtifact;
    };
const TerminalStages = new Set<Stage>([
  'COMPLETE',
  'WITHDRAWN',
  'CLOSED_TECHNICAL',
  'CLOSED_NO_CONSENT',
  'CLOSED_INELIGIBLE',
]);
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
const json = (value: unknown) => JSON.stringify(value);
function fail(code: string, status = 409): never {
  throw new FoundationError(code, status);
}
function requireValue(condition: unknown, code: string, status = 409): asserts condition {
  if (!condition) fail(code, status);
}
function readyStage(trial: TrialRow): Stage {
  return `${trial.phase === 'core' ? 'CORE' : 'PROBE'}_${trial.period}_READY` as Stage;
}
function runningStage(trial: TrialRow): Stage {
  return `${trial.phase === 'core' ? 'CORE' : 'PROBE'}_${trial.period}_RUNNING` as Stage;
}
export function withinDeadline(now: Date, deadline: Date, policy: RuntimePolicy) {
  return policy.acceptance_boundary === 'AT_OR_BEFORE'
    ? now.getTime() <= deadline.getTime()
    : now.getTime() < deadline.getTime();
}

export class SessionRuntime {
  constructor(
    readonly db: Kysely<Database>,
    readonly options: RuntimeOptions,
  ) {
    requireValue(
      options.environment !== 'production' && process.env.NODE_ENV !== 'production',
      'MAIN_STUDY_RUNTIME_DISABLED',
      403,
    );
    if (options.localTreatments)
      requireValue(
        options.environment === 'test' && process.env.NODE_ENV === 'test',
        'LOCAL_TREATMENTS_TEST_ENV_REQUIRED',
        403,
      );
    if (options.testClock || options.testFault)
      requireValue(
        options.environment === 'test' && process.env.NODE_ENV === 'test',
        'TEST_CAPABILITY_FORBIDDEN',
        403,
      );
  }
  private async now(tx: Tx) {
    const now = this.options.testClock
      ? new Date(this.options.testClock().getTime())
      : (
          await sql<{
            now: Date;
          }>`select date_trunc('milliseconds',clock_timestamp()) as now`.execute(tx)
        ).rows[0]!.now;
    requireValue(Number.isFinite(now.getTime()), 'SERVER_CLOCK_INVALID', 503);
    return now;
  }
  private async cohort(tx: Tx, id: string) {
    return tx
      .selectFrom('runtime_cohorts')
      .selectAll()
      .where('cohort_id', '=', id)
      .executeTakeFirstOrThrow();
  }
  private async runtimeCompatible(tx: Tx, session: SessionRow, policy: RuntimePolicy, now: Date) {
    const resources = await runtimeResources(
      this.options.root,
      policy,
      this.options.localTreatments,
    );
    if (resources.runtimeManifest.checksum === session.runtime_manifest_checksum) return true;
    await tx
      .updateTable('sessions')
      .set({ technical_hold: true, connection_status: 'UNKNOWN' })
      .where('session_id', '=', session.session_id)
      .execute();
    const prior = await tx
      .selectFrom('technical_deviations')
      .select('deviation_id')
      .where('session_id', '=', session.session_id)
      .where('code', '=', 'RUNTIME_VERSION_INCOMPATIBLE')
      .executeTakeFirst();
    if (!prior)
      await this.deviation(tx, session, null, 'RUNTIME_VERSION_INCOMPATIBLE', now, 'MAJOR', {
        expected_manifest_checksum: session.runtime_manifest_checksum,
        observed_manifest_checksum: resources.runtimeManifest.checksum,
        deadline_extended: false,
      });
    return false;
  }
  private async scenario(tx: Tx, trial: TrialRow) {
    const row = await tx
      .selectFrom('scenario_packs')
      .selectAll()
      .where('checksum', '=', trial.scenario_checksum)
      .executeTakeFirstOrThrow();
    const result = loadScenario(
      { content: row.content, checksum: row.checksum },
      {
        environment: this.options.environment === 'test' ? 'test' : 'development',
        expectedScenarioVersion: trial.scenario_version,
      },
    );
    requireValue(
      result.content.scenario_id === trial.scenario_id &&
        trial.validator_version === VALIDATOR_VERSION,
      'TRIAL_VERSION_INCOMPATIBLE',
      503,
    );
    return result;
  }
  private async revision(tx: Tx, trial: TrialRow): Promise<PlanRevisionRow> {
    requireValue(trial.current_revision !== null, 'TRIAL_NOT_STARTED');
    const row = await tx
      .selectFrom('plan_revisions')
      .selectAll()
      .where('trial_id', '=', trial.trial_id)
      .where('revision', '=', trial.current_revision)
      .executeTakeFirstOrThrow();
    requireValue(checksum(row.content) === row.state_hash, 'COMMITTED_STATE_HASH_MISMATCH', 503);
    return row;
  }
  async createCohort(input: {
    cohort_id: string;
    cohort_kind: 'pilot' | 'main';
    policy?: RuntimePolicy;
    testSeedHex?: string;
  }) {
    z.uuid().parse(input.cohort_id);
    const policy = RuntimePolicySchema.parse(input.policy ?? DraftRuntimePolicy);
    if (input.testSeedHex !== undefined)
      requireValue(
        this.options.environment === 'test' && process.env.NODE_ENV === 'test',
        'TEST_SEED_FORBIDDEN',
        403,
      );
    const assets = await runtimeResources(this.options.root, policy, this.options.localTreatments);
    return this.db.transaction().execute(async (tx) => {
      // hashtext (not hashtextextended, PG11+) keeps this working on hosted PostgreSQL 10.
      await sql`select pg_advisory_xact_lock(hashtext(${input.cohort_id}::text))`.execute(tx);
      const existing = await tx
        .selectFrom('runtime_cohorts')
        .selectAll()
        .where('cohort_id', '=', input.cohort_id)
        .executeTakeFirst();
      if (existing) {
        requireValue(
          existing.cohort_kind === input.cohort_kind &&
            checksum(existing.policy) === checksum(policy),
          'COHORT_ID_REUSE_CONFLICT',
        );
        return {
          cohort_id: existing.cohort_id,
          allocation_checksum: existing.allocation_checksum,
          runtime_manifest_checksum: existing.runtime_manifest_checksum,
        };
      }
      const parent = await tx
        .selectFrom('version_manifests')
        .selectAll()
        .where('checksum', '=', assets.parent.checksum)
        .executeTakeFirst();
      requireValue(parent, 'FOUNDATION_METADATA_SEED_REQUIRED', 503);
      const study = await tx
        .selectFrom('study_versions')
        .selectAll()
        .where('study_version_id', '=', parent.study_version_id)
        .executeTakeFirstOrThrow();
      const config = ResearchConfigurationSchema.parse(study.content);
      requireValue(
        config.validator_version === VALIDATOR_VERSION && config.main_study_enabled === false,
        'FOUNDATION_VERSION_INCOMPATIBLE',
        503,
      );
      await tx
        .insertInto('runtime_manifests')
        .values({
          checksum: assets.runtimeManifest.checksum,
          parent_manifest_checksum: parent.checksum,
          allocation_checksum: assets.allocation.allocation_checksum,
          content: json(assets.runtimeManifest.content),
        })
        .onConflict((oc) => oc.column('checksum').doNothing())
        .execute();
      const randomized = permuteSlots(assets.allocation.slots, input.testSeedHex);
      await tx
        .insertInto('runtime_cohorts')
        .values({
          cohort_id: input.cohort_id,
          cohort_kind: input.cohort_kind,
          synthetic: true,
          study_version_id: study.study_version_id,
          manifest_checksum: parent.checksum,
          runtime_manifest_checksum: assets.runtimeManifest.checksum,
          allocation_checksum: assets.allocation.allocation_checksum,
          seed_hex: randomized.seed_hex,
          seed_version: randomized.seed_version,
          algorithm: randomized.algorithm,
          permutation: json(randomized.permutation),
          policy: json(policy),
        })
        .execute();
      await tx
        .insertInto('allocation_slots')
        .values(
          assets.allocation.slots.map((slot) => ({
            ...slot,
            cohort_id: input.cohort_id,
            position: randomized.permutation.indexOf(slot.slot_id),
          })),
        )
        .execute();
      return {
        cohort_id: input.cohort_id,
        allocation_checksum: assets.allocation.allocation_checksum,
        runtime_manifest_checksum: assets.runtimeManifest.checksum,
      };
    });
  }
  async assignSynthetic(cohortId: string, participantId: string = randomUUID()) {
    z.uuid().parse(cohortId);
    z.uuid().parse(participantId);
    return this.db.transaction().execute(async (tx) => {
      const cohort = await tx
        .selectFrom('runtime_cohorts')
        .selectAll()
        .where('cohort_id', '=', cohortId)
        .forUpdate()
        .executeTakeFirst();
      requireValue(cohort, 'COHORT_NOT_FOUND', 404);
      const previous = await tx
        .selectFrom('assignments')
        .selectAll()
        .where('cohort_id', '=', cohortId)
        .where('participant_id', '=', participantId)
        .executeTakeFirst();
      if (previous) {
        const session = await tx
          .selectFrom('sessions')
          .select('session_id')
          .where('assignment_id', '=', previous.assignment_id)
          .executeTakeFirstOrThrow();
        return { assignment: previous, session_id: session.session_id };
      }
      const participant = await tx
        .selectFrom('participants')
        .selectAll()
        .where('participant_id', '=', participantId)
        .executeTakeFirst();
      requireValue(
        !participant || participant.cohort_id === cohortId,
        'PARTICIPANT_COHORT_MISMATCH',
      );
      if (participant) requireValue(participant.status === 'ACTIVE', 'PARTICIPANT_WITHDRAWN');
      // A new session runs on the code deployed now, so it is pinned to the current runtime
      // manifest even when its cohort was opened by an earlier deploy. The cohort's slot design
      // and study manifest must still match, which keeps its 30 orders balanced.
      const assets = await runtimeResources(
        this.options.root,
        RuntimePolicySchema.parse(cohort.policy),
        this.options.localTreatments,
      );
      requireValue(
        assets.parent.checksum === cohort.manifest_checksum &&
          assets.allocation.allocation_checksum === cohort.allocation_checksum,
        'COHORT_VERSION_INCOMPATIBLE',
      );
      await tx
        .insertInto('runtime_manifests')
        .values({
          checksum: assets.runtimeManifest.checksum,
          parent_manifest_checksum: assets.parent.checksum,
          allocation_checksum: assets.allocation.allocation_checksum,
          content: json(assets.runtimeManifest.content),
        })
        .onConflict((oc) => oc.column('checksum').doNothing())
        .execute();
      const runtimeManifestChecksum = assets.runtimeManifest.checksum;
      // A slot whose participant was purged has no assignment left and is offered again, so the
      // cohort still ends with its 30 balanced orders.
      const slot = await tx
        .selectFrom('allocation_slots as s')
        .leftJoin('assignments as a', (join) =>
          join.onRef('a.cohort_id', '=', 's.cohort_id').onRef('a.slot_id', '=', 's.slot_id'),
        )
        .select(['s.slot_id', 's.mode_order', 's.scenario_order', 's.probe_template'])
        .where('s.cohort_id', '=', cohortId)
        .where('a.assignment_id', 'is', null)
        .orderBy('s.position')
        .executeTakeFirst();
      requireValue(slot, 'ALLOCATION_POOL_EXHAUSTED');
      const now = await this.now(tx);
      if (!participant)
        await tx
          .insertInto('participants')
          .values({
            participant_id: participantId,
            cohort_id: cohortId,
            synthetic: true,
            status: 'ACTIVE',
          })
          .execute();
      const assignment = await tx
        .insertInto('assignments')
        .values({
          assignment_id: randomUUID(),
          participant_id: participantId,
          cohort_id: cohortId,
          slot_id: slot.slot_id,
          allocation_checksum: cohort.allocation_checksum,
          assigned_at: now,
        })
        .returningAll()
        .executeTakeFirstOrThrow();
      const session = await tx
        .insertInto('sessions')
        .values({
          session_id: randomUUID(),
          assignment_id: assignment.assignment_id,
          participant_id: participantId,
          cohort_id: cohortId,
          study_version_id: cohort.study_version_id,
          manifest_checksum: cohort.manifest_checksum,
          runtime_manifest_checksum: runtimeManifestChecksum,
          stage: 'CONSENT',
          stage_revision: 0,
          lease_client_id: null,
          writer_epoch: null,
          lease_expires_at: null,
          connection_status: 'UNKNOWN',
          technical_hold: false,
          terminal_reason: null,
          event_sequence: 0,
          last_event_hash: null,
          last_server_at: now,
        })
        .returningAll()
        .executeTakeFirstOrThrow();
      const study = await tx
        .selectFrom('study_versions')
        .select('content')
        .where('study_version_id', '=', cohort.study_version_id)
        .executeTakeFirstOrThrow();
      const config = ResearchConfigurationSchema.parse(study.content);
      const conditions = [
        ...[0, 1, 2].map((p) => ({
          phase: 'core' as const,
          period: p + 1,
          mode: slot.mode_order[p]! as 'A' | 'B' | 'C',
          scenario_id: 'S' + slot.scenario_order[p],
        })),
        ...PROBE_TEMPLATES[slot.probe_template].map(([mode, scenario_id], p) => ({
          phase: 'probe' as const,
          period: p + 1,
          mode,
          scenario_id,
        })),
      ];
      for (const condition of conditions) {
        const pack = await tx
          .selectFrom('scenario_packs')
          .selectAll()
          .where('scenario_id', '=', condition.scenario_id)
          .where('scenario_version', '=', config.scenario_version)
          .executeTakeFirstOrThrow();
        loadScenario(
          { content: pack.content, checksum: pack.checksum },
          {
            environment: 'development',
            expectedScenarioVersion: config.scenario_version,
            expectedCatalogVersion: config.catalog_version,
          },
        );
        await tx
          .insertInto('trials')
          .values({
            trial_id: randomUUID(),
            session_id: session.session_id,
            participant_id: participantId,
            ...condition,
            study_version_id: cohort.study_version_id,
            manifest_checksum: cohort.manifest_checksum,
            runtime_manifest_checksum: runtimeManifestChecksum,
            scenario_checksum: pack.checksum,
            validator_version: config.validator_version,
            scenario_version: config.scenario_version,
            app_version: this.options.localTreatments ? '0.4.0' : config.app_version,
            ai_policy_version: this.options.localTreatments
              ? LOCAL_POLICY_VERSION
              : config.ai_policy_version,
            status: 'PLANNED',
            current_revision: null,
            started_at: null,
            deadline_at: null,
            closed_at: null,
            terminal_reason: null,
            missing_reason: null,
            agent_status: condition.mode === 'A' ? 'DISABLED' : 'NOT_IMPLEMENTED',
            scheduling_allowed: false,
            event_sequence: 0,
            last_event_hash: null,
          })
          .execute();
      }
      await appendEvent(
        tx,
        session,
        null,
        'ASSIGNMENT_CREATED',
        {
          assignment_id: assignment.assignment_id,
          slot_id: assignment.slot_id,
          allocation_checksum: cohort.allocation_checksum,
        },
        now,
        'system',
        null,
      );
      await appendEvent(
        tx,
        session,
        null,
        'SESSION_CREATED',
        { assignment_id: assignment.assignment_id, synthetic: true },
        now,
        'system',
        null,
      );
      return { assignment, session_id: session.session_id };
    });
  }
  async issueCredential(sessionId: string, kind: 'HUMAN' | 'AGENT' = 'HUMAN') {
    z.uuid().parse(sessionId);
    z.enum(['HUMAN', 'AGENT']).parse(kind);
    return this.db.transaction().execute(async (tx) => {
      const session = await tx
        .selectFrom('sessions')
        .selectAll()
        .where('session_id', '=', sessionId)
        .forUpdate()
        .executeTakeFirstOrThrow();
      requireValue(!TerminalStages.has(session.stage), 'SESSION_CLOSED');
      const cohort = await this.cohort(tx, session.cohort_id),
        now = await this.now(tx),
        token = randomBytes(32).toString('base64url'),
        id = randomUUID();
      await tx
        .insertInto('session_credentials')
        .values({
          credential_id: id,
          session_id: sessionId,
          token_hash: hashToken(token),
          kind,
          expires_at: new Date(now.getTime() + cohort.policy.credential_ttl_ms),
          revoked_at: null,
        })
        .execute();
      await appendEvent(
        tx,
        session,
        null,
        'CREDENTIAL_ISSUED',
        { credential_id: id, kind },
        now,
        'system',
        null,
      );
      return { token, credential_id: id, session_id: sessionId };
    });
  }
  private async authenticate(tx: Tx, token: string) {
    requireValue(/^[A-Za-z0-9_-]{43}$/.test(token), 'SESSION_UNAUTHORIZED', 401);
    const credential = await tx
      .selectFrom('session_credentials')
      .selectAll()
      .where('token_hash', '=', hashToken(token))
      .executeTakeFirst();
    requireValue(credential && !credential.revoked_at, 'SESSION_UNAUTHORIZED', 401);
    const session = await tx
      .selectFrom('sessions')
      .selectAll()
      .where('session_id', '=', credential.session_id)
      .forUpdate()
      .executeTakeFirstOrThrow();
    return { credential, session };
  }
  private async changeStage(
    tx: Tx,
    session: SessionRow,
    to: Stage,
    now: Date,
    reason: string,
    commandId: string | null,
    actor: 'human' | 'system' = 'human',
  ) {
    const next = await tx
      .updateTable('sessions')
      .set({
        stage: to,
        stage_revision: session.stage_revision + 1,
        last_server_at: now,
        ...(TerminalStages.has(to)
          ? {
              terminal_reason: reason,
              lease_client_id: null,
              writer_epoch: null,
              lease_expires_at: null,
            }
          : {}),
      })
      .where('session_id', '=', session.session_id)
      .returningAll()
      .executeTakeFirstOrThrow();
    await appendEvent(
      tx,
      next,
      null,
      'SESSION_STAGE_CHANGED',
      { from: session.stage, to, reason },
      now,
      actor,
      commandId,
    );
    return next;
  }
  private async deviation(
    tx: Tx,
    session: SessionRow,
    trial: TrialRow | null,
    code: string,
    now: Date,
    severity: 'MINOR' | 'MAJOR' = 'MINOR',
    details: Record<string, unknown> = {},
  ) {
    const id = randomUUID();
    await tx
      .insertInto('technical_deviations')
      .values({
        deviation_id: id,
        session_id: session.session_id,
        trial_id: trial?.trial_id ?? null,
        code,
        severity,
        content: json(details),
        recorded_at: now,
      })
      .execute();
    const snapshot =
      trial && trial.current_revision !== null
        ? await tx
            .selectFrom('plan_revisions')
            .select('state_hash')
            .where('trial_id', '=', trial.trial_id)
            .where('revision', '=', trial.current_revision)
            .executeTakeFirst()
        : null;
    await appendEvent(
      tx,
      session,
      trial,
      'TECHNICAL_FAILURE',
      { deviation_id: id, reason: code, severity },
      now,
      'system',
      null,
      snapshot?.state_hash ?? null,
      snapshot?.state_hash ?? null,
    );
    return id;
  }
  private async storeReceipt(
    tx: Tx,
    session: SessionRow,
    command: InternalCommand,
    bodyHash: string,
    receipt: RuntimeReceipt,
    now: Date,
  ) {
    await tx
      .insertInto('command_receipts')
      .values({
        session_id: session.session_id,
        command_id: command.command_id,
        body_hash: bodyHash,
        content: json(receipt),
        recorded_at: now,
      })
      .execute();
    return receipt;
  }
  async command(token: string, input: unknown) {
    const parsed = RuntimeCommandSchema.safeParse(input);
    requireValue(parsed.success, 'COMMAND_SCHEMA_INVALID', 400);
    return this.execute(token, parsed.data);
  }
  async testOnlyArtifact(token: string, input: unknown) {
    requireValue(
      this.options.environment === 'test' && process.env.NODE_ENV === 'test',
      'TEST_ARTIFACT_ADAPTER_FORBIDDEN',
      403,
    );
    const schema = z.strictObject({
      command_id: z.uuid(),
      client_id: z.uuid(),
      writer_epoch: z.uuid(),
      expected_session_revision: z.number().int().min(0),
      artifact: ArtifactSchema,
    });
    const parsed = schema.safeParse(input);
    requireValue(parsed.success, 'ARTIFACT_CONTRACT_INVALID', 400);
    return this.execute(token, { ...parsed.data, action: 'TEST_ARTIFACT' });
  }

  async formArtifact(
    token: string,
    input: unknown,
    persist: (tx: Tx, session: SessionRow, now: Date) => Promise<void>,
  ) {
    requireValue(
      this.options.developmentForms &&
        this.options.environment !== 'production' &&
        process.env.NODE_ENV !== 'production',
      'DEVELOPMENT_FORM_DISABLED',
      403,
    );
    const schema = z.strictObject({
      command_id: z.uuid(),
      client_id: z.uuid(),
      writer_epoch: z.uuid(),
      expected_session_revision: z.number().int().min(0),
      artifact: ArtifactSchema,
    });
    const parsed = schema.safeParse(input);
    requireValue(parsed.success, 'ARTIFACT_CONTRACT_INVALID', 400);
    return this.execute(token, { ...parsed.data, action: 'TEST_ARTIFACT' }, persist);
  }
  private async execute(
    token: string,
    command: InternalCommand,
    persist?: (tx: Tx, session: SessionRow, now: Date) => Promise<void>,
  ): Promise<RuntimeReceipt> {
    let knownSessionId: string | undefined;
    let receipt: RuntimeReceipt;
    try {
      receipt = await this.db.transaction().execute(async (tx) => {
        const authenticated = await this.authenticate(tx, token);
        let session = authenticated.session;
        const credential = authenticated.credential;
        knownSessionId = session.session_id;
        let trial =
          'trial_id' in command
            ? await tx
                .selectFrom('trials')
                .selectAll()
                .where('trial_id', '=', command.trial_id)
                .where('session_id', '=', session.session_id)
                .forUpdate()
                .executeTakeFirst()
            : await tx
                .selectFrom('trials')
                .selectAll()
                .where('session_id', '=', session.session_id)
                .where('status', '=', 'RUNNING')
                .forUpdate()
                .executeTakeFirst();
        const now = await this.now(tx),
          bodyHash = checksum({ command, principal_kind: credential.kind });
        requireValue(
          credential.expires_at.getTime() > now.getTime(),
          'SESSION_CREDENTIAL_EXPIRED',
          401,
        );
        requireValue(credential.kind === 'HUMAN', 'HUMAN_CREDENTIAL_REQUIRED', 403);
        const old = await tx
          .selectFrom('command_receipts')
          .selectAll()
          .where('session_id', '=', session.session_id)
          .where('command_id', '=', command.command_id)
          .executeTakeFirst();
        if (old) {
          if (old.body_hash === bodyHash) return old.content as RuntimeReceipt;
          await this.deviation(tx, session, null, 'COMMAND_ID_REUSE', now, 'MAJOR', {
            original_body_hash: old.body_hash,
            reused_body_hash: bodyHash,
          });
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
          return {
            ok: false,
            command_id: command.command_id,
            session_id: session.session_id,
            error_code: 'COMMAND_ID_REUSE_CONFLICT',
            http_status: 409,
          };
        }
        const reject = async (code: string, status = 409) => {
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
          return this.storeReceipt(
            tx,
            session,
            command,
            bodyHash,
            {
              ok: false,
              command_id: command.command_id,
              session_id: session.session_id,
              error_code: code,
              http_status: status,
            },
            now,
          );
        };
        if ('trial_id' in command && !trial) return reject('TRIAL_NOT_ASSIGNED', 404);
        if (session.last_server_at && now.getTime() < session.last_server_at.getTime()) {
          await tx
            .updateTable('sessions')
            .set({ technical_hold: true, connection_status: 'UNKNOWN' })
            .where('session_id', '=', session.session_id)
            .execute();
          await this.deviation(
            tx,
            session,
            trial ?? null,
            'SERVER_CLOCK_REGRESSION',
            now,
            'MAJOR',
            {
              last_server_at: session.last_server_at.toISOString(),
              observed_server_at: now.toISOString(),
            },
          );
          return reject('SERVER_CLOCK_UNCERTAIN', 503);
        }
        const cohort = await this.cohort(tx, session.cohort_id),
          policy = RuntimePolicySchema.parse(cohort.policy);
        if (
          command.action !== 'WITHDRAW' &&
          !(await this.runtimeCompatible(tx, session, policy, now))
        )
          return reject('RUNTIME_VERSION_INCOMPATIBLE', 503);
        if (
          trial?.status === 'RUNNING' &&
          trial.deadline_at &&
          !withinDeadline(now, trial.deadline_at, policy)
        ) {
          await this.closeTrial(tx, session, trial, 'TIMEOUT', now, null, 'DEADLINE_EXPIRED');
          if (command.action !== 'WITHDRAW')
            return this.storeReceipt(
              tx,
              session,
              command,
              bodyHash,
              {
                ok: false,
                command_id: command.command_id,
                session_id: session.session_id,
                error_code: 'TRIAL_TIMED_OUT',
                http_status: 409,
              },
              now,
            );
          session = await tx
            .selectFrom('sessions')
            .selectAll()
            .where('session_id', '=', session.session_id)
            .executeTakeFirstOrThrow();
          trial = await tx
            .selectFrom('trials')
            .selectAll()
            .where('trial_id', '=', trial.trial_id)
            .executeTakeFirstOrThrow();
        }
        if (TerminalStages.has(session.stage)) return reject('SESSION_TERMINAL');
        if (
          command.action !== 'WITHDRAW' &&
          command.expected_session_revision !== session.stage_revision
        )
          return reject('STALE_SESSION_REVISION');
        if (command.action === 'ACQUIRE_WRITER') {
          if (
            session.lease_expires_at &&
            session.lease_expires_at.getTime() > now.getTime() &&
            session.lease_client_id !== command.client_id
          )
            return reject('WRITER_LEASE_HELD', 423);
          const same =
            session.lease_client_id === command.client_id &&
            session.lease_expires_at &&
            session.lease_expires_at.getTime() > now.getTime();
          const epoch = same ? session.writer_epoch! : randomUUID(),
            expiry = new Date(now.getTime() + policy.writer_lease_ms);
          await tx
            .updateTable('sessions')
            .set({
              lease_client_id: command.client_id,
              writer_epoch: epoch,
              lease_expires_at: expiry,
              connection_status: 'CONNECTED',
              last_server_at: now,
            })
            .where('session_id', '=', session.session_id)
            .execute();
          await appendEvent(
            tx,
            session,
            null,
            'LEASE_ACQUIRED',
            { client_id: command.client_id, writer_epoch: epoch, expires_at: expiry.toISOString() },
            now,
            'human',
            command.command_id,
          );
          return this.storeReceipt(
            tx,
            session,
            command,
            bodyHash,
            {
              ok: true,
              command_id: command.command_id,
              session_id: session.session_id,
              writer_epoch: epoch,
              lease_expires_at: expiry.toISOString(),
              stage_revision: session.stage_revision,
            },
            now,
          );
        }
        if (
          command.action !== 'WITHDRAW' &&
          (session.lease_client_id !== command.client_id ||
            session.writer_epoch !== command.writer_epoch ||
            !session.lease_expires_at ||
            session.lease_expires_at.getTime() <= now.getTime())
        )
          return reject('WRITER_LEASE_INVALID', 423);
        if (
          session.technical_hold &&
          command.action !== 'WITHDRAW' &&
          command.action !== 'REPORT_INTERRUPTION'
        )
          return reject('TECHNICAL_HOLD_ACTIVE', 423);
        await tx
          .updateTable('sessions')
          .set({ last_server_at: now })
          .where('session_id', '=', session.session_id)
          .execute();
        let details: Record<string, unknown> = {};
        if (command.action === 'TEST_ARTIFACT') {
          const artifact = command.artifact;
          if (artifact.stage !== session.stage) return reject('ARTIFACT_STAGE_MISMATCH');
          if (artifact.stage.startsWith('TLX_')) {
            const item = artifact as Extract<StageArtifact, { trial_id: string }>;
            const previous = await tx
              .selectFrom('trials')
              .selectAll()
              .where('trial_id', '=', item.trial_id)
              .where('session_id', '=', session.session_id)
              .where('phase', '=', 'core')
              .where('period', '=', Number(artifact.stage.slice(-1)))
              .executeTakeFirst();
            if (
              !previous ||
              ![
                'SUBMITTED',
                'TIMED_OUT',
                ...(this.options.developmentForms ? ['TECHNICALLY_ABORTED'] : []),
              ].includes(previous.status)
            )
              return reject('TLX_TRIAL_ARTIFACT_MISMATCH');
            if ((item.response_status === 'COMPLETE') !== (item.response_hash !== null))
              return reject('TLX_RESPONSE_EVIDENCE_INVALID');
          }
          await persist?.(tx, session, now);
          const id = randomUUID(),
            artifactHash = checksum(artifact);
          await tx
            .insertInto('stage_artifacts')
            .values({
              artifact_id: id,
              session_id: session.session_id,
              stage: artifact.stage,
              source: this.options.developmentForms ? 'DEVELOPMENT_FORM' : 'TEST_SIMULATION',
              synthetic: true,
              artifact_hash: artifactHash,
              content: json(artifact),
              command_id: command.command_id,
              recorded_at: now,
            })
            .execute();
          await appendEvent(
            tx,
            session,
            null,
            'STAGE_ARTIFACT_RECORDED',
            {
              artifact_id: id,
              artifact_hash: artifactHash,
              stage: artifact.stage,
              source: this.options.developmentForms ? 'DEVELOPMENT_FORM' : 'TEST_SIMULATION',
            },
            now,
            'system',
            command.command_id,
          );
          const next: Partial<Record<Stage, Stage>> = {
            CONSENT: 'SCREENING',
            SCREENING: 'BASELINE',
            BASELINE: 'TUTORIAL',
            TUTORIAL: 'COMPREHENSION_CHECK',
            COMPREHENSION_CHECK: 'CORE_1_READY',
            TLX_1: 'CORE_2_READY',
            TLX_2: 'CORE_3_READY',
            TLX_3: this.options.developmentForms ? 'DEBRIEF' : 'PROBE_1_READY',
            DEBRIEF: 'COMPLETE',
          };
          let to = next[artifact.stage];
          if (artifact.stage === 'CONSENT' && !artifact.accepted) to = 'CLOSED_NO_CONSENT';
          if (artifact.stage === 'SCREENING' && !artifact.eligible) to = 'CLOSED_INELIGIBLE';
          if (artifact.stage === 'COMPREHENSION_CHECK' && !artifact.passed) to = session.stage;
          if (!to) return reject('ARTIFACT_TRANSITION_UNSUPPORTED');
          if (to !== session.stage)
            session = await this.changeStage(
              tx,
              session,
              to,
              now,
              `ARTIFACT_${artifact.stage}`,
              command.command_id,
            );
          if (TerminalStages.has(to)) await this.markUnstartedMissing(tx, session, to);
          details = {
            artifact_id: id,
            artifact_hash: artifactHash,
            stage: session.stage,
            stage_revision: session.stage_revision,
          };
        } else if (command.action === 'WITHDRAW') {
          if (trial?.status === 'RUNNING')
            await this.closeTrial(tx, session, trial, 'TECHNICAL_ABORT', now, null, 'WITHDRAWAL');
          await tx
            .updateTable('participants')
            .set({ status: 'WITHDRAWN' })
            .where('participant_id', '=', session.participant_id)
            .execute();
          session = await this.changeStage(
            tx,
            session,
            'WITHDRAWN',
            now,
            'SYNTHETIC_WITHDRAWAL',
            command.command_id,
          );
          await this.markUnstartedMissing(tx, session, 'WITHDRAWAL');
          await appendEvent(
            tx,
            session,
            null,
            'SESSION_WITHDRAWN',
            { reason: 'SYNTHETIC_WITHDRAWAL' },
            now,
            'human',
            command.command_id,
          );
          details = { stage: session.stage, stage_revision: session.stage_revision };
        } else if (command.action === 'REPORT_INTERRUPTION') {
          await tx
            .updateTable('sessions')
            .set({
              technical_hold: true,
              connection_status:
                command.reason === 'NETWORK_INTERRUPTION' ? 'DISCONNECTED' : 'UNKNOWN',
            })
            .where('session_id', '=', session.session_id)
            .execute();
          await this.deviation(tx, session, trial ?? null, command.reason, now, 'MINOR', {
            elapsed_activity: 'UNKNOWN',
            deadline_extended: false,
          });
          details = { technical_hold: true, deadline_extended: false };
        } else {
          requireValue(trial, 'TRIAL_NOT_ASSIGNED', 404);
          if (command.action === 'PREPARE_TRIAL') {
            if (session.stage !== readyStage(trial) || trial.status !== 'PLANNED')
              return reject('TRIAL_PREPARE_NOT_ALLOWED');
            await this.scenario(tx, trial);
            await tx
              .updateTable('trials')
              .set({ status: 'PREPARING' })
              .where('trial_id', '=', trial.trial_id)
              .execute();
            await appendEvent(
              tx,
              session,
              trial,
              'TRIAL_PREPARING',
              { trial_id: trial.trial_id },
              now,
              'human',
              command.command_id,
            );
            details = { trial_id: trial.trial_id, status: 'PREPARING' };
          } else if (command.action === 'START_TRIAL') {
            if (session.stage !== readyStage(trial) || trial.status !== 'PREPARING')
              return reject('TRIAL_START_NOT_ALLOWED');
            const pack = await this.scenario(tx, trial);
            const plan = TripPlanSchema.parse({
              plan_revision_id: randomUUID(),
              revision: 0,
              scenario_id: trial.scenario_id,
              scenario_version: trial.scenario_version,
              catalog_checksum: pack.content.catalog_checksum,
              transport: [],
              accommodations: [],
              activities: [],
              meals: [],
              acknowledged_fee_ids: [],
            });
            const hash = checksum(plan),
              deadline = new Date(
                now.getTime() +
                  (trial.phase === 'core' ? policy.core_trial_ms : policy.probe_trial_ms),
              );
            await tx
              .insertInto('plan_revisions')
              .values({
                plan_revision_id: plan.plan_revision_id,
                trial_id: trial.trial_id,
                revision: 0,
                state_hash: hash,
                state_before_hash: null,
                content: json(plan),
                actor_kind: 'SYSTEM',
                command_id: command.command_id,
                created_at: now,
              })
              .execute();
            const running = await tx
              .updateTable('trials')
              .set({
                status: 'RUNNING',
                current_revision: 0,
                started_at: now,
                deadline_at: deadline,
              })
              .where('trial_id', '=', trial.trial_id)
              .returningAll()
              .executeTakeFirstOrThrow();
            session = await this.changeStage(
              tx,
              session,
              runningStage(running),
              now,
              'HUMAN_TRIAL_START',
              command.command_id,
            );
            await appendEvent(
              tx,
              session,
              running,
              'TRIAL_START',
              {
                deadline_at: deadline.toISOString(),
                policy_checksum: checksum(policy),
                revision: 0,
              },
              now,
              'human',
              command.command_id,
              null,
              hash,
            );
            details = {
              trial_id: trial.trial_id,
              status: 'RUNNING',
              revision: 0,
              state_hash: hash,
              started_at: now.toISOString(),
              deadline_at: deadline.toISOString(),
              stage_revision: session.stage_revision,
            };
          } else {
            if (trial.status !== 'RUNNING' || session.stage !== runningStage(trial))
              return reject('TRIAL_ALREADY_CLOSED_OR_NOT_RUNNING');
            if (command.expected_revision !== trial.current_revision)
              return reject('STALE_PLAN_REVISION');
            const prior = await this.revision(tx, trial);
            if (command.action === 'SAVE_PLAN') {
              const pack = await this.scenario(tx, trial);
              if (this.options.developmentForms && trial.mode === 'C') {
                const control = await tx
                  .selectFrom('v2_controls')
                  .select('status')
                  .where('trial_id', '=', trial.trial_id)
                  .executeTakeFirst();
                if (control?.status === 'ACTIVE') return reject('HUMAN_EDIT_REQUIRES_PAUSE', 423);
              }
              if (trial.mode === 'C' && trial.agent_status === 'ACTIVE')
                return reject('HUMAN_EDIT_REQUIRES_PAUSE', 423);
              let committed;
              try {
                committed = await commitPlan(
                  tx,
                  trial,
                  PublicScenarioSchema.strip().parse(pack.content),
                  command.selections,
                  'HUMAN',
                  command.command_id,
                  now,
                  this.options.testFault,
                );
              } catch (error) {
                if (error instanceof FoundationError && error.code === 'PLAN_REFERENCE_INVALID')
                  return reject(error.code, 400);
                throw error;
              }
              const { plan, hash } = committed;
              await appendEvent(
                tx,
                session,
                trial,
                this.options.developmentForms || trial.ai_policy_version === LOCAL_POLICY_VERSION
                  ? 'HUMAN_EDIT'
                  : 'PLAN_REVISION_SAVED',
                { revision: plan.revision, revision_id: plan.plan_revision_id },
                now,
                'human',
                command.command_id,
                prior.state_hash,
                hash,
              );
              details = { trial_id: trial.trial_id, revision: plan.revision, state_hash: hash };
            } else if (command.action === 'FINAL_SUBMIT') {
              const closed = await this.closeTrial(
                tx,
                session,
                trial,
                'HUMAN_SUBMIT',
                now,
                command.command_id,
                'HUMAN_FINAL_SUBMISSION',
              );
              details = {
                trial_id: trial.trial_id,
                status: 'SUBMITTED',
                submission_id: closed.submission_id,
                revision: prior.revision,
                state_hash: prior.state_hash,
                accepted_at: now.toISOString(),
                stage_revision: closed.stage_revision,
              };
            }
          }
        }
        this.options.testFault?.('BEFORE_RECEIPT');
        return this.storeReceipt(
          tx,
          session,
          command,
          bodyHash,
          { ok: true, command_id: command.command_id, session_id: session.session_id, ...details },
          now,
        );
      });
    } catch (error) {
      if (knownSessionId && error instanceof FoundationError && error.statusCode >= 500) {
        try {
          await this.operatorHold(knownSessionId, error.code);
        } catch {
          fail('TRANSACTION_FAILED_AUDIT_UNCONFIRMED', 503);
        }
      }
      if (knownSessionId && !(error instanceof FoundationError)) {
        try {
          await this.operatorHold(knownSessionId, 'TRANSACTION_ROLLED_BACK', false);
        } catch {
          fail('TRANSACTION_FAILED_AUDIT_UNCONFIRMED', 503);
        }
        fail('COMMAND_TRANSACTION_ROLLED_BACK', 503);
      }
      throw error;
    }
    if (!receipt.ok)
      fail(
        String(receipt.error_code),
        typeof receipt.http_status === 'number' ? receipt.http_status : 409,
      );
    return receipt;
  }
  private async closeTrial(
    tx: Tx,
    session: SessionRow,
    trial: TrialRow,
    kind: 'HUMAN_SUBMIT' | 'TIMEOUT' | 'TECHNICAL_ABORT',
    now: Date,
    commandId: string | null,
    reason: string,
  ) {
    requireValue(trial.status === 'RUNNING' && trial.deadline_at, 'TRIAL_NOT_RUNNING');
    if (
      this.options.developmentForms &&
      kind === 'TIMEOUT' &&
      trial.ai_service_status === 'FAILED'
    ) {
      kind = 'TECHNICAL_ABORT';
      reason = 'AI_SERVICE_UNRESOLVED_AT_DEADLINE';
    }
    const cohort = await this.cohort(tx, session.cohort_id);
    if (this.options.developmentForms)
      await tx
        .updateTable('v2_controls')
        .set({ status: 'PAUSED', epoch: sql`epoch + 1`, visible_until: null })
        .where('trial_id', '=', trial.trial_id)
        .execute();
    if (this.options.localTreatments)
      await tx
        .updateTable('m4_agent_controls')
        .set({
          status: 'PAUSED',
          visible_until: null,
          next_action_at: null,
          authority_epoch: sql`authority_epoch + 1`,
        })
        .where('trial_id', '=', trial.trial_id)
        .execute();
    if (kind === 'HUMAN_SUBMIT')
      requireValue(
        withinDeadline(now, trial.deadline_at, cohort.policy),
        'HUMAN_SUBMIT_AFTER_DEADLINE',
      );
    const revision = await this.revision(tx, trial),
      pack = await this.scenario(tx, trial);
    const report = validatePlan(pack, revision.content, { evaluated_at: now.toISOString() });
    requireValue(
      report.input_state_hash === revision.state_hash &&
        report.validator_version === trial.validator_version,
      'VALIDATOR_PROVENANCE_MISMATCH',
      503,
    );
    requireValue(
      !report.constraint_results.some((c) =>
        ['SCENARIO_INTEGRITY_INVALID', 'PLAN_VERSION_MISMATCH'].includes(c.machine_readable_reason),
      ),
      'TECHNICAL_VALIDATION_FAILURE',
      503,
    );
    const id = randomUUID(),
      status =
        kind === 'HUMAN_SUBMIT'
          ? 'SUBMITTED'
          : kind === 'TIMEOUT'
            ? 'TIMED_OUT'
            : 'TECHNICALLY_ABORTED';
    const success =
      trial.phase === 'probe' ||
      kind === 'TECHNICAL_ABORT' ||
      (this.options.developmentForms && trial.ai_service_status === 'FAILED')
        ? null
        : kind === 'HUMAN_SUBMIT' && report.is_complete && report.all_constraints_pass
          ? 1
          : 0;
    await tx
      .insertInto('submissions')
      .values({
        submission_id: id,
        trial_id: trial.trial_id,
        plan_revision_id: revision.plan_revision_id,
        closure_kind: kind,
        actor_kind: kind === 'HUMAN_SUBMIT' ? 'HUMAN' : 'SYSTEM',
        snapshot: json(revision.content),
        state_hash: revision.state_hash,
        admitted_at: now,
        deadline_at: trial.deadline_at,
        deadline_status:
          kind === 'HUMAN_SUBMIT'
            ? 'WITHIN_DEADLINE'
            : kind === 'TIMEOUT'
              ? 'EXPIRED'
              : 'NOT_APPLICABLE',
        terminal_reason: reason,
        verified_task_success: success,
        outcome_classification:
          trial.phase === 'probe'
            ? 'SYNTHETIC_PROBE_ONLY'
            : kind === 'TECHNICAL_ABORT' ||
                (this.options.developmentForms && trial.ai_service_status === 'FAILED')
              ? reason === 'WITHDRAWAL'
                ? 'WITHDRAWAL_MISSING'
                : 'TECHNICAL_MISSING'
              : 'SYNTHETIC_CORE_OUTCOME',
        scope: 'SYNTHETIC_QA_NOT_RESEARCH_OUTCOME',
      })
      .execute();
    this.options.testFault?.('AFTER_SUBMISSION_INSERT');
    if (this.options.developmentForms) {
      const open = await tx
        .selectFrom('v2_observations')
        .selectAll()
        .where('trial_id', '=', trial.trial_id)
        .where('ended_at', 'is', null)
        .execute();
      for (const interval of open) {
        const end = new Date(Math.min(now.getTime(), interval.last_seen_at.getTime() + 5000));
        await tx
          .updateTable('v2_observations')
          .set({
            ended_at: end,
            server_duration_ms: Math.max(0, end.getTime() - interval.started_at.getTime()),
            quality: end.getTime() < now.getTime() ? 'GAP_CAPPED' : 'OBSERVED_PROXY',
          })
          .where('interval_id', '=', interval.interval_id)
          .execute();
      }
      await appendEvent(
        tx,
        session,
        trial,
        'VALIDATION_RESULT',
        {
          details: {
            scope: 'PRIMARY_FIRST',
            submission_id: id,
            verified_task_success: success,
            report,
          },
        },
        now,
        'system',
        commandId,
      );
    }
    await tx
      .insertInto('validator_reports')
      .values({
        report_id: randomUUID(),
        submission_id: id,
        trial_id: trial.trial_id,
        validator_version: trial.validator_version,
        input_state_hash: report.input_state_hash,
        content: json(report),
      })
      .execute();
    this.options.testFault?.('AFTER_VALIDATOR_REPORT_INSERT');
    await tx
      .updateTable('trials')
      .set({
        status,
        closed_at: now,
        terminal_reason: reason,
        missing_reason:
          kind === 'TECHNICAL_ABORT'
            ? reason
            : this.options.developmentForms && trial.ai_service_status === 'FAILED'
              ? 'AI_SERVICE_UNRESOLVED_AT_HUMAN_SUBMIT'
              : null,
        agent_status: 'STOPPED',
        scheduling_allowed: false,
      })
      .where('trial_id', '=', trial.trial_id)
      .execute();
    if (kind === 'HUMAN_SUBMIT')
      await appendEvent(
        tx,
        session,
        trial,
        'FINAL_SUBMIT',
        { submission_id: id, revision: revision.revision, deadline_status: 'WITHIN_DEADLINE' },
        now,
        'human',
        commandId,
        revision.state_hash,
        revision.state_hash,
      );
    else if (kind === 'TIMEOUT')
      await appendEvent(
        tx,
        session,
        trial,
        'TRIAL_TIMEOUT',
        { submission_id: id, deadline_at: trial.deadline_at.toISOString() },
        now,
        'system',
        null,
        revision.state_hash,
        revision.state_hash,
      );
    else
      await this.deviation(tx, session, trial, reason, now, 'MAJOR', {
        primary_outcome: 'MISSING',
        submission_id: id,
      });
    this.options.testFault?.('AFTER_DOMAIN_EVENT');
    let next = session;
    if (kind !== 'TECHNICAL_ABORT' || reason === 'AI_SERVICE_UNRESOLVED_AT_DEADLINE')
      next = await this.changeStage(
        tx,
        session,
        trial.phase === 'core'
          ? (`TLX_${trial.period}` as Stage)
          : trial.period === 1
            ? 'PROBE_2_READY'
            : 'DEBRIEF',
        now,
        kind,
        commandId,
        kind === 'HUMAN_SUBMIT' ? 'human' : 'system',
      );
    return { submission_id: id, stage_revision: next.stage_revision };
  }
  private async markUnstartedMissing(tx: Tx, session: SessionRow, reason: string) {
    await tx
      .updateTable('trials')
      .set({ missing_reason: reason })
      .where('session_id', '=', session.session_id)
      .where('missing_reason', 'is', null)
      .where('status', 'in', ['PLANNED', 'PREPARING'])
      .execute();
  }

  async getState(token: string, clientId: string) {
    z.uuid().parse(clientId);
    return this.db.transaction().execute(async (tx) => {
      const authenticated = await this.authenticate(tx, token);
      let session = authenticated.session;
      const credential = authenticated.credential;
      const running = await tx
        .selectFrom('trials')
        .selectAll()
        .where('session_id', '=', session.session_id)
        .where('status', '=', 'RUNNING')
        .forUpdate()
        .executeTakeFirst();
      const now = await this.now(tx);
      requireValue(
        credential.expires_at.getTime() > now.getTime(),
        'SESSION_CREDENTIAL_EXPIRED',
        401,
      );
      const cohort = await this.cohort(tx, session.cohort_id);
      const versionCompatible = await this.runtimeCompatible(tx, session, cohort.policy, now);
      if (!versionCompatible) {
        // Preserve diagnostic reads, but do not derive new outcomes under a changed runtime.
      } else if (session.last_server_at && now.getTime() < session.last_server_at.getTime()) {
        await tx
          .updateTable('sessions')
          .set({ technical_hold: true, connection_status: 'UNKNOWN' })
          .where('session_id', '=', session.session_id)
          .execute();
        await this.deviation(
          tx,
          session,
          running ?? null,
          'SERVER_CLOCK_REGRESSION',
          now,
          'MAJOR',
          { observed_server_at: now.toISOString(), activity_during_gap: 'UNKNOWN' },
        );
      } else if (running?.deadline_at && !withinDeadline(now, running.deadline_at, cohort.policy)) {
        await this.closeTrial(
          tx,
          session,
          running,
          'TIMEOUT',
          now,
          null,
          'DEADLINE_EXPIRED_ON_RECONNECT',
        );
      }
      session = await tx
        .selectFrom('sessions')
        .selectAll()
        .where('session_id', '=', session.session_id)
        .executeTakeFirstOrThrow();
      const trials = await tx
        .selectFrom('trials')
        .selectAll()
        .where('session_id', '=', session.session_id)
        .orderBy('phase')
        .orderBy('period')
        .execute();
      const match = /^(CORE|PROBE)_(\d)_(READY|RUNNING)$/.exec(session.stage);
      const tlx = /^TLX_(\d)$/.exec(session.stage);
      const current = trials.find((t) =>
        match
          ? t.phase === (match[1] === 'CORE' ? 'core' : 'probe') && t.period === Number(match[2])
          : tlx
            ? t.phase === 'core' && t.period === Number(tlx[1])
            : false,
      );
      const currentRevision =
        current && current.current_revision !== null ? await this.revision(tx, current) : null;
      const receipts = await tx
        .selectFrom('command_receipts')
        .select(['command_id', 'content'])
        .where('session_id', '=', session.session_id)
        .orderBy('recorded_at', 'desc')
        .limit(20)
        .execute();
      const deviations = await tx
        .selectFrom('technical_deviations')
        .select(['code', 'severity', 'recorded_at'])
        .where('session_id', '=', session.session_id)
        .orderBy('recorded_at', 'desc')
        .limit(20)
        .execute();
      const assignment = await tx
        .selectFrom('assignments')
        .select(['assignment_id', 'slot_id', 'allocation_checksum'])
        .where('assignment_id', '=', session.assignment_id)
        .executeTakeFirstOrThrow();
      return {
        session_id: session.session_id,
        participant_id: session.participant_id,
        stage: session.stage,
        stage_revision: session.stage_revision,
        study_version_id: session.study_version_id,
        manifest_checksum: session.manifest_checksum,
        runtime_manifest_checksum: session.runtime_manifest_checksum,
        assignment,
        synthetic: true,
        main_study_enabled: false,
        runtime_version_compatible: versionCompatible,
        read_only:
          credential.kind !== 'HUMAN' ||
          TerminalStages.has(session.stage) ||
          session.technical_hold ||
          session.lease_client_id !== clientId ||
          !session.lease_expires_at ||
          session.lease_expires_at.getTime() <= now.getTime(),
        writer_epoch: session.lease_client_id === clientId ? session.writer_epoch : null,
        lease_expires_at:
          session.lease_client_id === clientId
            ? (session.lease_expires_at?.toISOString() ?? null)
            : null,
        technical_hold: session.technical_hold,
        connection_status: session.connection_status,
        terminal_reason: session.terminal_reason,
        trials: trials.map((t) => ({
          trial_id: t.trial_id,
          phase: t.phase,
          period: t.period,
          mode: t.mode,
          scenario_id: t.scenario_id,
          status: t.status,
          scenario_checksum: t.scenario_checksum,
          validator_version: t.validator_version,
          started_at: t.started_at?.toISOString() ?? null,
          deadline_at: t.deadline_at?.toISOString() ?? null,
          revision: t.current_revision,
          missing_reason: t.missing_reason,
          agent_status: t.agent_status,
          scheduling_allowed: t.scheduling_allowed,
        })),
        current_trial_id: current?.trial_id ?? null,
        plan: currentRevision?.content ?? null,
        state_hash: currentRevision?.state_hash ?? null,
        existing_command_receipts: receipts.map((r) => ({
          command_id: r.command_id,
          receipt: r.content,
        })),
        deviations,
        server_time_utc: now.toISOString(),
        deadline_policy_status: 'DRAFT',
        timing_activity_coverage: 'NOT_MEASURED_M3',
      };
    });
  }
  async getReceipt(token: string, commandId: string) {
    z.uuid().parse(commandId);
    return this.db.transaction().execute(async (tx) => {
      const { credential, session } = await this.authenticate(tx, token),
        now = await this.now(tx);
      requireValue(
        credential.expires_at.getTime() > now.getTime(),
        'SESSION_CREDENTIAL_EXPIRED',
        401,
      );
      const receipt = await tx
        .selectFrom('command_receipts')
        .select('content')
        .where('session_id', '=', session.session_id)
        .where('command_id', '=', commandId)
        .executeTakeFirst();
      requireValue(receipt, 'COMMAND_RECEIPT_NOT_FOUND', 404);
      return receipt.content;
    });
  }
  async expireDueTrials(cohortId?: string) {
    let query = this.db
      .selectFrom('trials')
      .innerJoin('sessions', 'sessions.session_id', 'trials.session_id')
      .select(['trials.trial_id', 'trials.session_id'])
      .where('trials.status', '=', 'RUNNING')
      .orderBy('trials.deadline_at')
      .limit(100);
    if (cohortId) query = query.where('sessions.cohort_id', '=', cohortId);
    const candidates = await query.execute();
    let closed = 0;
    for (const candidate of candidates) {
      const result = await this.db.transaction().execute(async (tx) => {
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
        if (trial.status !== 'RUNNING') return false;
        const now = await this.now(tx),
          cohort = await this.cohort(tx, session.cohort_id);
        if (!(await this.runtimeCompatible(tx, session, cohort.policy, now))) return false;
        if (session.last_server_at && now.getTime() < session.last_server_at.getTime()) {
          await tx
            .updateTable('sessions')
            .set({ technical_hold: true, connection_status: 'UNKNOWN' })
            .where('session_id', '=', session.session_id)
            .execute();
          await this.deviation(tx, session, trial, 'SERVER_CLOCK_REGRESSION', now, 'MAJOR');
          return false;
        }
        if (!trial.deadline_at || withinDeadline(now, trial.deadline_at, cohort.policy))
          return false;
        await this.closeTrial(tx, session, trial, 'TIMEOUT', now, null, 'SERVER_DEADLINE_SWEEP');
        return true;
      });
      if (result) closed++;
    }
    return closed;
  }
  async operatorHold(sessionId: string, reason: string, hold = true) {
    z.uuid().parse(sessionId);
    requireValue(/^[A-Z_]{1,64}$/.test(reason), 'DEVIATION_REASON_INVALID', 400);
    return this.db.transaction().execute(async (tx) => {
      const session = await tx
        .selectFrom('sessions')
        .selectAll()
        .where('session_id', '=', sessionId)
        .forUpdate()
        .executeTakeFirstOrThrow();
      const trial = await tx
        .selectFrom('trials')
        .selectAll()
        .where('session_id', '=', sessionId)
        .where('status', '=', 'RUNNING')
        .forUpdate()
        .executeTakeFirst();
      const now = await this.now(tx);
      if (hold && !TerminalStages.has(session.stage))
        await tx
          .updateTable('sessions')
          .set({ technical_hold: true, connection_status: 'UNKNOWN' })
          .where('session_id', '=', sessionId)
          .execute();
      await this.deviation(tx, session, trial ?? null, reason, now, hold ? 'MAJOR' : 'MINOR', {
        deadline_extended: false,
        activity_during_interruption: 'UNKNOWN',
      });
      return {
        session_id: sessionId,
        technical_hold: hold && !TerminalStages.has(session.stage),
        deadline_extended: false,
      };
    });
  }
  async resolveHold(sessionId: string) {
    z.uuid().parse(sessionId);
    return this.db.transaction().execute(async (tx) => {
      const session = await tx
        .selectFrom('sessions')
        .selectAll()
        .where('session_id', '=', sessionId)
        .forUpdate()
        .executeTakeFirstOrThrow();
      requireValue(!TerminalStages.has(session.stage), 'SESSION_TERMINAL');
      const now = await this.now(tx);
      requireValue(
        !session.last_server_at || now.getTime() >= session.last_server_at.getTime(),
        'SERVER_CLOCK_UNCERTAIN',
        503,
      );
      await tx
        .updateTable('sessions')
        .set({ technical_hold: false, connection_status: 'CONNECTED', last_server_at: now })
        .where('session_id', '=', sessionId)
        .execute();
      await appendEvent(
        tx,
        session,
        null,
        'TECHNICAL_HOLD_CLEARED',
        { reason: 'OPERATOR_RECONCILIATION' },
        now,
        'system',
        null,
      );
      return { session_id: sessionId, technical_hold: false, deadline_extended: false };
    });
  }
  async abortSessionTechnically(sessionId: string, reason = 'TECHNICAL_FAILURE') {
    z.uuid().parse(sessionId);
    return this.db.transaction().execute(async (tx) => {
      const session = await tx
        .selectFrom('sessions')
        .selectAll()
        .where('session_id', '=', sessionId)
        .forUpdate()
        .executeTakeFirstOrThrow();
      return this.abortLockedSession(tx, session, reason);
    });
  }

  async abortLockedSession(
    tx: Tx,
    session: SessionRow,
    reason: string,
    { administrativeQa = false } = {},
  ) {
    requireValue(/^[A-Z_]{1,64}$/.test(reason), 'DEVIATION_REASON_INVALID', 400);
    let current = session;
    const trial = await tx
      .selectFrom('trials')
      .selectAll()
      .where('session_id', '=', session.session_id)
      .where('status', '=', 'RUNNING')
      .forUpdate()
      .executeTakeFirst();
    const now = await this.now(tx);
    if (TerminalStages.has(session.stage)) {
      await this.deviation(tx, session, null, reason, now, 'MAJOR', {
        prior_outcomes_preserved: true,
      });
      return { session_id: session.session_id, stage: session.stage };
    }
    if (trial?.deadline_at) {
      const cohort = await this.cohort(tx, session.cohort_id);
      const expired = !withinDeadline(now, trial.deadline_at, cohort.policy);
      await this.closeTrial(
        tx,
        session,
        trial,
        expired && !administrativeQa ? 'TIMEOUT' : 'TECHNICAL_ABORT',
        now,
        null,
        reason,
      );
      current = await tx
        .selectFrom('sessions')
        .selectAll()
        .where('session_id', '=', session.session_id)
        .executeTakeFirstOrThrow();
    } else {
      await this.deviation(
        tx,
        session,
        null,
        reason,
        now,
        'MAJOR',
        administrativeQa ? { prior_outcomes_preserved: true } : { primary_outcome: 'NOT_STARTED' },
      );
    }
    const closed = await this.changeStage(
      tx,
      current,
      'CLOSED_TECHNICAL',
      now,
      reason,
      null,
      'system',
    );
    await this.markUnstartedMissing(tx, closed, reason);
    return { session_id: closed.session_id, stage: closed.stage };
  }
}
