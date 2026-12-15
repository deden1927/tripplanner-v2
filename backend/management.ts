import { randomUUID } from 'node:crypto';
import { sql, type Transaction } from 'kysely';
import type { Database } from '../core/database/client.js';
import { checksum, FoundationError } from '../core/packages/domain/src/index.js';
import {
  closedStages,
  managed,
  qaScopes,
  type Confirmation,
  type Selection,
} from '../shared/management.js';
import { researchData } from './research.js';
import type { z } from 'zod';

type Tx = Transaction<Database>;
type Owner = { participant_id: string; session_id: string; trial_id: string | null };

export async function managementPreview(tx: Tx, selection: Selection) {
  const data = await researchData(tx);
  const category = selection.category;
  const key = managed[category].key;
  const requested = selection.scope === 'selected' ? new Set(selection.ids) : null;
  const source = data[category] as (Owner & { exclusion_status: string })[];
  const ids = (row: Owner) => String((row as unknown as Record<string, unknown>)[key]);
  const lookup = new Map(data.participants.map((p) => [p.participant_id, p]));
  const isQa = (p: (typeof data.participants)[number]) =>
    p.synthetic && p.cohort_kind === 'pilot' && qaScopes.includes(p.data_scope);
  const targets = source
    .filter(
      (row) =>
        (category === 'participants' || row.exclusion_status !== 'EXCLUDED') &&
        (requested
          ? requested.has(ids(row))
          : selection.scope !== 'all-qa' || isQa(lookup.get(row.participant_id)!)),
    )
    .sort((a, b) => ids(a).localeCompare(ids(b)));
  if (requested && targets.length !== requested.size)
    throw new FoundationError('MANAGEMENT_SELECTION_CHANGED', 409);
  const owners = [...new Set(targets.map((row) => row.participant_id))].map((id) =>
    lookup.get(id)!,
  );
  const permanent = category === 'participants' && owners.every(isQa);
  if (category === 'participants' && owners.some(isQa) && !permanent)
    throw new FoundationError('MANAGEMENT_MIXED_SCOPE', 409);
  const counts = owners.map((p) => ({
    participant_id: p.participant_id,
    participant_code: p.participant_code,
    participant_name: p.participant_name,
    stage: p.stage,
    data_scope: p.data_scope,
    trials: data.results.filter((row) => row.participant_id === p.participant_id).length,
    tlx: data.tlx.filter((row) => row.participant_id === p.participant_id).length,
    events: data.events.filter((row) => row.participant_id === p.participant_id).length,
    chats: data.turns.filter((row) => row.participant_id === p.participant_id).length,
    actions: data.tools.filter((row) => row.participant_id === p.participant_id).length,
    recovery: data.recovery.filter((row) => row.participant_id === p.participant_id).length,
    qualitative: data.qualitative.filter((row) => row.participant_id === p.participant_id).length,
  }));
  const inFlight = new Set(
    data.turns.filter((t) => ['QUEUED', 'RUNNING'].includes(t.status)).map((t) => t.participant_id),
  );
  const active = counts.filter(
    (p) => !closedStages.includes(p.stage) || inFlight.has(p.participant_id),
  ).length;
  const hash = checksum({
    selection,
    ids: targets.map(ids),
    permanent,
    counts: counts.map(({ participant_name: _, ...rest }) => rest),
  });
  return {
    targets,
    ids,
    preview: {
      hash,
      count: targets.length,
      active,
      permanent,
      participants: counts,
      trial_count: counts.reduce((total, p) => total + p.trials, 0),
      needs_word: permanent && selection.scope !== 'selected',
    },
  };
}

async function purgeSubject(tx: Tx, participantId: string) {
  await sql`select set_config('tripplanner.qa_purge_subject',${participantId},true)`.execute(tx);
  const sessions = tx
    .selectFrom('sessions')
    .select('session_id')
    .where('participant_id', '=', participantId);
  const trials = tx
    .selectFrom('trials')
    .select('trial_id')
    .where('participant_id', '=', participantId);
  const turns = tx.selectFrom('v2_ai_turns').select('turn_id').where('session_id', 'in', sessions);
  const proposals = tx
    .selectFrom('v2_proposals')
    .select('proposal_id')
    .where('trial_id', 'in', trials);

  // Records which slots a purge freed. The slot itself is offered to the next participant, so
  // the cohort can still reach its 30 balanced orders.
  await tx
    .insertInto('v2_retired_slots')
    .columns(['cohort_id', 'slot_id'])
    .expression(
      tx
        .selectFrom('assignments')
        .select(['cohort_id', 'slot_id'])
        .where('participant_id', '=', participantId),
    )
    .onConflict((oc) => oc.doNothing())
    .execute();
  await tx.deleteFrom('v2_data_exclusions').where('participant_id', '=', participantId).execute();
  await tx.deleteFrom('v2_proposal_decisions').where('proposal_id', 'in', proposals).execute();
  await tx.deleteFrom('v2_proposals').where('trial_id', 'in', trials).execute();
  await tx.deleteFrom('v2_tool_receipts').where('turn_id', 'in', turns).execute();
  await tx.deleteFrom('v2_ai_exchanges').where('turn_id', 'in', turns).execute();
  await tx.deleteFrom('v2_ai_turns').where('session_id', 'in', sessions).execute();
  await tx.deleteFrom('v2_controls').where('trial_id', 'in', trials).execute();
  await tx.deleteFrom('v2_recovery_attempts').where('trial_id', 'in', trials).execute();
  await tx.deleteFrom('v2_recovery').where('trial_id', 'in', trials).execute();
  await tx.deleteFrom('v2_observations').where('trial_id', 'in', trials).execute();
  await tx.deleteFrom('v2_forms').where('participant_id', '=', participantId).execute();
  await tx.deleteFrom('m4_agent_controls').where('trial_id', 'in', trials).execute();
  await tx.deleteFrom('m4_recommendation_decisions').where('trial_id', 'in', trials).execute();
  await tx.deleteFrom('m4_demo_sessions').where('session_id', 'in', sessions).execute();
  await tx.deleteFrom('validator_reports').where('trial_id', 'in', trials).execute();
  await tx.deleteFrom('submissions').where('trial_id', 'in', trials).execute();
  await tx.deleteFrom('domain_events').where('participant_id', '=', participantId).execute();
  await tx.deleteFrom('technical_deviations').where('session_id', 'in', sessions).execute();
  await tx.deleteFrom('plan_revisions').where('trial_id', 'in', trials).execute();
  await tx.deleteFrom('trials').where('participant_id', '=', participantId).execute();
  await tx.deleteFrom('command_receipts').where('session_id', 'in', sessions).execute();
  await tx.deleteFrom('stage_artifacts').where('session_id', 'in', sessions).execute();
  await tx.deleteFrom('session_credentials').where('session_id', 'in', sessions).execute();
  await tx
    .deleteFrom('v2_participant_identity')
    .where('participant_id', '=', participantId)
    .execute();
  await tx.deleteFrom('v2_enrollments').where('participant_id', '=', participantId).execute();
  await tx.deleteFrom('sessions').where('participant_id', '=', participantId).execute();
  await tx.deleteFrom('assignments').where('participant_id', '=', participantId).execute();
  await tx.deleteFrom('participants').where('participant_id', '=', participantId).execute();
}

export async function applyManagement(tx: Tx, input: z.infer<typeof Confirmation>) {
  // Same row locks as participant commands. Recompute after locking to reject stale previews.
  const initial = await managementPreview(tx, input.selection);
  const owners = initial.preview.participants.map((p) => p.participant_id);
  if (!owners.length) throw new FoundationError('MANAGEMENT_EMPTY', 409);
  await tx
    .selectFrom('sessions')
    .select('session_id')
    .where('participant_id', 'in', owners)
    .orderBy('session_id')
    .forUpdate()
    .execute();
  const { preview, targets, ids } = await managementPreview(tx, input.selection);
  if (preview.hash !== input.preview_hash)
    throw new FoundationError('MANAGEMENT_SELECTION_CHANGED', 409);
  if (preview.active) throw new FoundationError('MANAGEMENT_ACTIVE_SESSION', 409);
  if (preview.needs_word && input.confirmation !== 'HAPUS')
    throw new FoundationError('MANAGEMENT_CONFIRMATION_REQUIRED', 400);
  const actionId = randomUUID();
  await tx
    .insertInto('v2_data_management_audit')
    .values({
      action_id: actionId,
      category: input.selection.category,
      disposition: preview.permanent ? 'PURGED' : 'EXCLUDED',
      affected_count: preview.count,
      reason: input.reason,
    })
    .execute();
  if (preview.permanent) {
    for (const participant of preview.participants)
      await purgeSubject(tx, participant.participant_id);
  } else {
    for (const row of targets)
      await tx
        .insertInto('v2_data_exclusions')
        .values({
          action_id: actionId,
          category: input.selection.category,
          row_id: ids(row),
          participant_id: row.participant_id,
          session_id: row.session_id,
          trial_id: row.trial_id,
        })
        .execute();
  }
  return { count: preview.count, permanent: preview.permanent };
}
