import { Temporal } from '@js-temporal/polyfill';
import {
  TimestampSchema,
  TripPlanSchema,
  ValidationResultSchema,
  type ConstraintResult,
  type ConstraintStatus,
  type ValidationResult,
} from '../../shared-contracts/src/index.js';
import { checksum, deepFreeze, overlapsNight, type DeepReadonly } from '../../domain/src/index.js';
import { loadScenario, type LoadedScenario } from '../../scenario-engine/src/index.js';

export const VALIDATOR_VERSION = 'validator-m2-v1';
const IDS = ['C1', 'C2', 'C3', 'C4', 'C5'] as const;
const CONDITIONS = {
  C1: 'All applicable catalog costs including mandatory fees <= configured integer IDR budget',
  C2: 'Required return instant satisfies the configured deadline comparator',
  C3: 'No selected travel interval overlaps the configured local prohibited interval',
  C4: 'Every stay has lift OR qualifying ground-floor rooms and sufficient configured capacity',
  C5: 'Every required meal has known compatible structured dietary metadata',
} as const;

function result(
  id: (typeof IDS)[number],
  status: ConstraintStatus,
  reason: string,
  observed: ConstraintResult['observed_value'] = null,
): ConstraintResult {
  return {
    constraint_id: id,
    status,
    machine_readable_reason: reason,
    observed_value: observed,
    required_condition: CONDITIONS[id],
  };
}

export function validatePlan(
  inputScenario: LoadedScenario,
  inputPlan: unknown,
  context: { evaluated_at: string },
): DeepReadonly<ValidationResult> {
  // All provenance is input-controlled by the trusted caller; this module has no clock or randomness.
  TimestampSchema.parse(context.evaluated_at);
  let inputHash: string;
  try {
    inputHash = checksum(inputPlan);
  } catch {
    inputHash = checksum({ invalid_non_json_input: true });
  }
  const parsed = TripPlanSchema.safeParse(inputPlan);
  const scenarioVersion = inputScenario?.content?.scenario_version ?? 'unknown-scenario';
  const scenarioHash = inputScenario?.checksum ?? checksum({ invalid_scenario: true });
  const finish = (constraints: ConstraintResult[], complete: boolean) => {
    const passed = constraints.filter((c) => c.status === 'PASS').length;
    return deepFreeze(
      ValidationResultSchema.parse({
        validator_version: VALIDATOR_VERSION,
        scenario_version: scenarioVersion,
        plan_revision_id: parsed.success ? parsed.data.plan_revision_id : null,
        evaluated_at: context.evaluated_at,
        is_complete: complete,
        constraint_results: constraints,
        constraints_passed: passed,
        constraints_total: 5,
        all_constraints_pass: complete && passed === 5,
        validation_trace_id: checksum({
          inputHash,
          scenarioHash,
          validator: VALIDATOR_VERSION,
          evaluated_at: context.evaluated_at,
        }),
        input_state_hash: inputHash,
        scenario_checksum: scenarioHash,
      }),
    );
  };
  const invalid = (reason: string) =>
    finish(
      IDS.map((id) => result(id, 'INVALID_INPUT', reason)),
      false,
    );
  if (!parsed.success) return invalid('PLAN_SCHEMA_INVALID');
  let scenario: LoadedScenario;
  try {
    scenario = loadScenario(inputScenario, {
      environment: inputScenario.content.purpose === 'TEST_ONLY' ? 'test' : 'development',
    });
  } catch {
    return invalid('SCENARIO_INTEGRITY_INVALID');
  }
  const s = scenario.content;
  const p = parsed.data;
  if (
    p.scenario_id !== s.scenario_id ||
    p.scenario_version !== s.scenario_version ||
    p.catalog_checksum !== s.catalog_checksum
  )
    return invalid('PLAN_VERSION_MISMATCH');
  const selections = [
    ...p.transport.map((choice) => ({ ...choice, kind: 'TRANSPORT' as const, rooms: 0 })),
    ...p.accommodations.map((choice) => ({ ...choice, kind: 'ACCOMMODATION' as const })),
    ...p.meals.map((choice) => ({ ...choice, kind: 'MEAL' as const, rooms: 0 })),
    ...p.activities.map((choice) => ({ ...choice, kind: 'ACTIVITY' as const, rooms: 0 })),
  ];
  if (new Set(selections.map((choice) => choice.slot_id)).size !== selections.length)
    return invalid('DUPLICATE_SELECTION_SLOT');
  if (new Set(p.acknowledged_fee_ids).size !== p.acknowledged_fee_ids.length)
    return invalid('DUPLICATE_FEE_REFERENCE');
  if (p.acknowledged_fee_ids.some((id) => !s.catalog.mandatory_fees.some((fee) => fee.id === id)))
    return invalid('UNKNOWN_FEE_REFERENCE');
  for (const choice of selections) {
    const slot = s.slots.find((item) => item.slot_id === choice.slot_id);
    if (!slot || slot.kind !== choice.kind || !slot.option_ids.includes(choice.option_id))
      return invalid('UNKNOWN_OR_UNSUPPORTED_SELECTION');
  }
  const missing = s.slots.filter(
    (slot) => slot.required && !selections.some((choice) => choice.slot_id === slot.slot_id),
  );
  const transport = p.transport.map((choice) => ({
    choice,
    slot: s.slots.find((slot) => slot.slot_id === choice.slot_id)!,
    option: s.catalog.transport.find((option) => option.id === choice.option_id)!,
  }));
  for (let i = 1; i < transport.length; i++) {
    const prev = transport[i - 1]!;
    const next = transport[i]!;
    if (
      prev.slot.order >= next.slot.order ||
      Temporal.Instant.compare(prev.option.arrival_at, next.option.departure_at) > 0 ||
      prev.option.to_location_id !== next.option.from_location_id
    )
      return invalid('ITINERARY_CHRONOLOGY_OR_ROUTE_INVALID');
  }

  const family = s.family.adults + s.family.children + s.family.elders;
  const costLines: { key: string; amount_idr: number }[] = [];
  const unknownCosts: string[] = [];
  let total = 0n;
  let overflow = false;
  const addCost = (
    key: string,
    price: { amount_idr: number | null; basis: string },
    roomNights = 0,
  ) => {
    if (price.amount_idr === null) {
      unknownCosts.push(key);
      return;
    }
    const units =
      price.basis === 'PER_PERSON' ? family : price.basis === 'PER_ROOM_NIGHT' ? roomNights : 1;
    const value = BigInt(price.amount_idr) * BigInt(units);
    total += value;
    if (value > BigInt(Number.MAX_SAFE_INTEGER) || total > BigInt(Number.MAX_SAFE_INTEGER))
      overflow = true;
    else costLines.push({ key, amount_idr: Number(value) });
  };
  const selectedItems: { id: string; slot_id: string; roomNights: number }[] = [];
  for (const choice of selections) {
    const slot = s.slots.find((item) => item.slot_id === choice.slot_id)!;
    const collection =
      choice.kind === 'TRANSPORT'
        ? s.catalog.transport
        : choice.kind === 'ACCOMMODATION'
          ? s.catalog.accommodations
          : choice.kind === 'MEAL'
            ? s.catalog.meals
            : s.catalog.activities;
    const option = collection.find((item) => item.id === choice.option_id)!;
    const roomNights = choice.kind === 'ACCOMMODATION' ? choice.rooms * slot.nights : 0;
    addCost(`${slot.slot_id}:${option.id}`, option.price, roomNights);
    selectedItems.push({ id: option.id, slot_id: slot.slot_id, roomNights });
  }
  for (const fee of s.catalog.mandatory_fees) {
    if (fee.scope === 'TRIP') addCost(`fee:${fee.id}:trip`, fee.price);
    else
      for (const item of selectedItems.filter((item) => item.id === fee.applies_to_item_id)) {
        addCost(`fee:${fee.id}:${item.slot_id}`, fee.price, item.roomNights);
      }
  }
  if (overflow) return invalid('COST_SAFE_INTEGER_OVERFLOW');
  const budgetObserved = {
    actual_total_idr: Number(total),
    limit_idr: s.rules.budget_limit_idr,
    cost_lines: costLines,
    unknown_cost_ids: unknownCosts,
    missing_slot_ids: missing.map((slot) => slot.slot_id),
  };
  const c1 =
    unknownCosts.length || missing.length
      ? result('C1', 'INCOMPLETE', 'COST_OR_SELECTION_INCOMPLETE', budgetObserved)
      : result(
          'C1',
          total <= BigInt(s.rules.budget_limit_idr) ? 'PASS' : 'FAIL',
          total <= BigInt(s.rules.budget_limit_idr) ? 'BUDGET_WITHIN_LIMIT' : 'BUDGET_EXCEEDED',
          budgetObserved,
        );

  const returnLeg = transport.find((leg) => leg.slot.is_return);
  const cmp = returnLeg
    ? Temporal.Instant.compare(returnLeg.option.arrival_at, s.rules.return_deadline)
    : null;
  const c2 =
    cmp === null
      ? result('C2', 'INCOMPLETE', 'RETURN_LEG_MISSING')
      : result(
          'C2',
          (s.rules.return_comparison === 'AT_OR_BEFORE' ? cmp <= 0 : cmp < 0) ? 'PASS' : 'FAIL',
          (s.rules.return_comparison === 'AT_OR_BEFORE' ? cmp <= 0 : cmp < 0)
            ? 'RETURN_ON_TIME'
            : 'RETURN_DEADLINE_VIOLATION',
          {
            returned_at: returnLeg!.option.arrival_at,
            deadline: s.rules.return_deadline,
            comparison: s.rules.return_comparison,
          },
        );

  const nightViolations = transport
    .filter((leg) =>
      overlapsNight(
        leg.option.departure_at,
        leg.option.arrival_at,
        s.timezone,
        s.rules.night_start,
        s.rules.night_end,
        s.rules.night_interval,
      ),
    )
    .map((leg) => leg.option.id);
  const c3 =
    missing.some((slot) => slot.kind === 'TRANSPORT') || transport.length === 0
      ? result('C3', 'INCOMPLETE', 'TRAVEL_COVERAGE_INCOMPLETE')
      : result(
          'C3',
          nightViolations.length ? 'FAIL' : 'PASS',
          nightViolations.length ? 'NIGHT_TRAVEL_OVERLAP' : 'NO_NIGHT_TRAVEL',
          {
            violating_ids: nightViolations,
            boundary: s.rules.night_interval,
            timezone: s.timezone,
          },
        );

  const inaccessible: string[] = [];
  const unknownAccess: string[] = [];
  for (const choice of p.accommodations) {
    const room = s.catalog.accommodations.find((item) => item.id === choice.option_id)!;
    const config = s.rules.required_room_configuration;
    const access = room.has_lift === true || room.ground_floor_room === true;
    if (
      room.capacity_per_room === null ||
      (!access && (room.has_lift === null || room.ground_floor_room === null)) ||
      (config !== null && room.room_configuration === null)
    )
      unknownAccess.push(room.id);
    else if (
      !access ||
      room.capacity_per_room * choice.rooms < family ||
      (config !== null && room.room_configuration !== config)
    )
      inaccessible.push(room.id);
  }
  const c4 =
    missing.some((slot) => slot.kind === 'ACCOMMODATION') ||
    p.accommodations.length === 0 ||
    unknownAccess.length
      ? result('C4', 'INCOMPLETE', 'ACCESSIBILITY_METADATA_OR_STAY_INCOMPLETE', {
          unknown_ids: unknownAccess,
        })
      : result(
          'C4',
          inaccessible.length ? 'FAIL' : 'PASS',
          inaccessible.length ? 'ACCESSIBILITY_OR_CAPACITY_VIOLATION' : 'ACCESSIBLE_STAYS',
          { violating_ids: inaccessible, family_size: family },
        );

  const foodViolations: string[] = [];
  const foodUnknown: string[] = [];
  for (const choice of p.meals) {
    const meal = s.catalog.meals.find((item) => item.id === choice.option_id)!;
    if (!meal.metadata_complete) foodUnknown.push(meal.id);
    else if (
      s.rules.required_food_tags.some((tag) => !meal.compatible_tags.includes(tag)) ||
      s.rules.prohibited_food_tags.some((tag) => meal.prohibited_tags_present.includes(tag))
    )
      foodViolations.push(meal.id);
  }
  const c5 =
    missing.some((slot) => slot.kind === 'MEAL') || p.meals.length === 0 || foodUnknown.length
      ? result('C5', 'INCOMPLETE', 'MEAL_OR_COMPATIBILITY_UNKNOWN', { unknown_ids: foodUnknown })
      : result(
          'C5',
          foodViolations.length ? 'FAIL' : 'PASS',
          foodViolations.length ? 'FOOD_RESTRICTION_VIOLATION' : 'FOOD_COMPATIBLE',
          { violating_ids: foodViolations },
        );
  const constraints = [c1, c2, c3, c4, c5];
  return finish(
    constraints,
    missing.length === 0 && constraints.every((c) => c.status === 'PASS' || c.status === 'FAIL'),
  );
}

// Future caller metadata cannot affect ground truth and is deliberately not an evaluator input.
export function evaluateForMode(
  scenario: LoadedScenario,
  plan: unknown,
  metadata: { mode: 'A' | 'B' | 'C' },
  context: { evaluated_at: string },
) {
  if (!['A', 'B', 'C'].includes(metadata.mode)) throw new Error('MODE_INVALID');
  return validatePlan(scenario, plan, context);
}
