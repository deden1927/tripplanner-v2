import { randomUUID } from 'node:crypto';
import type { Transaction, Selectable } from 'kysely';
import type { Database } from '../../../database/client.js';
import type {
  SessionRow as SessionTable,
  TrialRow as TrialTable,
} from '../../../database/runtime-tables.js';
type SessionRow = Selectable<SessionTable>;
type TrialRow = Selectable<TrialTable>;
import { checksum, FoundationError } from '../../domain/src/index.js';
import {
  RuntimeEventSchema,
  EventPayloads,
  type M3EventType,
  type M3DomainEvent,
} from '../../shared-contracts/src/runtime.js';
import { ResearchConfigurationSchema } from '../../shared-contracts/src/index.js';

export type Tx = Transaction<Database>;
export async function appendEvent(
  tx: Tx,
  session: SessionRow,
  trial: TrialRow | null,
  type: M3EventType,
  payload: unknown,
  now: Date,
  actor: 'human' | 'system' | 'agent',
  commandId: string | null,
  before: string | null = null,
  after: string | null = before,
) {
  const body = EventPayloads[type].parse(payload);
  const stream = trial
    ? await tx
        .selectFrom('trials')
        .select(['event_sequence', 'last_event_hash'])
        .where('trial_id', '=', trial.trial_id)
        .executeTakeFirstOrThrow()
    : await tx
        .selectFrom('sessions')
        .select(['event_sequence', 'last_event_hash'])
        .where('session_id', '=', session.session_id)
        .executeTakeFirstOrThrow();
  const study = await tx
    .selectFrom('study_versions')
    .select('content')
    .where('study_version_id', '=', session.study_version_id)
    .executeTakeFirstOrThrow();
  const config = ResearchConfigurationSchema.parse(study.content);
  const sequence = Number(stream.event_sequence) + 1;
  const elapsed = trial?.started_at ? now.getTime() - trial.started_at.getTime() : null;
  const base = {
    event_id: randomUUID(),
    participant_id: session.participant_id,
    session_id: session.session_id,
    trial_id: trial?.trial_id ?? null,
    phase: trial?.phase ?? 'session',
    period: trial?.period ?? null,
    mode: trial?.mode ?? null,
    scenario_id: trial?.scenario_id ?? null,
    event_type: type,
    timestamp_utc: now.toISOString(),
    elapsed_ms: elapsed !== null && elapsed >= 0 ? elapsed : null,
    event_sequence: sequence,
    entity_id: null,
    state_before_hash: before,
    state_after_hash: after,
    app_version: trial?.app_version ?? config.app_version,
    scenario_version: trial?.scenario_version ?? null,
    ai_policy_version: trial?.ai_policy_version ?? null,
    validator_version: trial?.validator_version ?? null,
    event_stream_id: `${trial ? 'trial' : 'session'}:${trial?.trial_id ?? session.session_id}`,
    schema_version: 'event-1',
    source: 'server',
    actor_type: actor,
    command_id: commandId,
    payload: body,
    study_version_id: session.study_version_id,
    manifest_checksum: session.manifest_checksum,
    runtime_manifest_checksum: session.runtime_manifest_checksum,
    prev_event_hash: stream.last_event_hash,
    payload_version: 'm3-payload-1',
  };
  const event = RuntimeEventSchema.parse({ ...base, event_hash: checksum(base) });
  await tx
    .insertInto('domain_events')
    .values({
      event_id: event.event_id,
      participant_id: event.participant_id,
      session_id: event.session_id,
      trial_id: event.trial_id,
      event_stream_id: event.event_stream_id,
      event_sequence: event.event_sequence,
      event_type: event.event_type,
      timestamp_utc: now,
      state_before_hash: before,
      state_after_hash: after,
      prev_event_hash: event.prev_event_hash,
      event_hash: event.event_hash,
      study_version_id: session.study_version_id,
      manifest_checksum: session.manifest_checksum,
      runtime_manifest_checksum: session.runtime_manifest_checksum,
      content: JSON.stringify(event),
    })
    .execute();
  if (trial)
    await tx
      .updateTable('trials')
      .set({ event_sequence: sequence, last_event_hash: event.event_hash })
      .where('trial_id', '=', trial.trial_id)
      .execute();
  else
    await tx
      .updateTable('sessions')
      .set({ event_sequence: sequence, last_event_hash: event.event_hash })
      .where('session_id', '=', session.session_id)
      .execute();
  return event;
}
export function verifyEventChain(events: readonly unknown[]) {
  const streams = new Map<string, { sequence: number; hash: string }>();
  for (const raw of events) {
    const event = RuntimeEventSchema.parse(raw);
    const previous = streams.get(event.event_stream_id);
    if (
      event.event_sequence !== (previous?.sequence ?? 0) + 1 ||
      event.prev_event_hash !== (previous?.hash ?? null)
    )
      throw new FoundationError('EVENT_SEQUENCE_OR_CHAIN_GAP');
    const { event_hash, ...base } = event;
    if (checksum(base) !== event_hash) throw new FoundationError('EVENT_HASH_MISMATCH');
    streams.set(event.event_stream_id, { sequence: event.event_sequence, hash: event.event_hash });
  }
  return { streams: streams.size, events: events.length };
}
export type StoredEvent = M3DomainEvent;
