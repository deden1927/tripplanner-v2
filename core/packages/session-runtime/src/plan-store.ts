import { randomUUID } from 'node:crypto';
import type { Selectable } from 'kysely';
import type { TrialRow } from '../../../database/runtime-tables.js';
import { TripPlanSchema, type PublicScenario } from '../../shared-contracts/src/index.js';
import { checksum, FoundationError } from '../../domain/src/index.js';
import type { Selections } from '../../domain/src/trip-summary.js';
import type { Tx } from './audit.js';
export function canonicalSelection(
  s: PublicScenario,
  trial: Pick<Selectable<TrialRow>, 'scenario_id' | 'scenario_version'>,
  priorRevision: number,
  selections: Selections,
) {
  const plan = TripPlanSchema.parse({
    ...selections,
    plan_revision_id: randomUUID(),
    revision: priorRevision + 1,
    scenario_id: trial.scenario_id,
    scenario_version: trial.scenario_version,
    catalog_checksum: s.catalog_checksum,
  });
  const groups = [
    ['TRANSPORT', plan.transport],
    ['ACCOMMODATION', plan.accommodations],
    ['MEAL', plan.meals],
    ['ACTIVITY', plan.activities],
  ] as const;
  const choices = groups.flatMap(([, items]) => items);
  if (
    new Set(choices.map((c) => c.slot_id)).size !== choices.length ||
    groups.some(([kind, items]) =>
      items.some(
        (c) =>
          !s.slots.some(
            (slot) =>
              slot.slot_id === c.slot_id &&
              slot.kind === kind &&
              slot.option_ids.includes(c.option_id),
          ),
      ),
    ) ||
    new Set(plan.acknowledged_fee_ids).size !== plan.acknowledged_fee_ids.length ||
    plan.acknowledged_fee_ids.some((id) => !s.catalog.mandatory_fees.some((f) => f.id === id))
  )
    throw new FoundationError('PLAN_REFERENCE_INVALID', 400);
  return plan;
}
export async function commitPlan(
  tx: Tx,
  trial: Selectable<TrialRow>,
  scenario: PublicScenario,
  selections: Selections,
  actor: 'HUMAN' | 'AGENT',
  commandId: string,
  now: Date,
  fault?: (point: string) => void,
) {
  if (trial.status !== 'RUNNING' || trial.current_revision === null)
    throw new FoundationError('TRIAL_NOT_RUNNING', 409);
  const prior = await tx
    .selectFrom('plan_revisions')
    .selectAll()
    .where('trial_id', '=', trial.trial_id)
    .where('revision', '=', trial.current_revision)
    .executeTakeFirstOrThrow();
  if (checksum(prior.content) !== prior.state_hash)
    throw new FoundationError('COMMITTED_STATE_HASH_MISMATCH', 503);
  const plan = canonicalSelection(scenario, trial, prior.revision, selections),
    hash = checksum(plan);
  await tx
    .insertInto('plan_revisions')
    .values({
      plan_revision_id: plan.plan_revision_id,
      trial_id: trial.trial_id,
      revision: plan.revision,
      state_hash: hash,
      state_before_hash: prior.state_hash,
      content: JSON.stringify(plan),
      actor_kind: actor,
      command_id: commandId,
      created_at: now,
    })
    .execute();
  fault?.('AFTER_REVISION_INSERT');
  await tx
    .updateTable('trials')
    .set({ current_revision: plan.revision })
    .where('trial_id', '=', trial.trial_id)
    .execute();
  return { plan, hash, prior_hash: prior.state_hash };
}
