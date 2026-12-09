import { Temporal } from '@js-temporal/polyfill';
import {
  ModeSchema,
  PublicScenarioSchema,
  ScenarioEnvelopeSchema,
  type Environment,
  type Mode,
  type ScenarioEnvelope,
} from '../../shared-contracts/src/index.js';
import {
  checksum,
  deepFreeze,
  FoundationError,
  zonedInstant,
  type DeepReadonly,
} from '../../domain/src/index.js';

export type LoadedScenario = DeepReadonly<ScenarioEnvelope>;
export interface LoadOptions {
  environment: Environment;
  expectedScenarioVersion?: string;
  expectedCatalogVersion?: string;
}

function ensure(condition: boolean, code: string): asserts condition {
  if (!condition) throw new FoundationError(code);
}
function unique(values: readonly string[], code: string): void {
  ensure(new Set(values).size === values.length, code);
}

export function loadScenario(input: unknown, options: LoadOptions): LoadedScenario {
  let candidate = input;
  if (typeof input === 'string') {
    try {
      candidate = JSON.parse(input) as unknown;
    } catch {
      throw new FoundationError('INVALID_JSON');
    }
  }
  const parsed = ScenarioEnvelopeSchema.safeParse(candidate);
  if (!parsed.success) throw new FoundationError('SCENARIO_SCHEMA_INVALID');
  const envelope = parsed.data;
  const s = envelope.content;
  ensure(checksum(s) === envelope.checksum, 'SCENARIO_CHECKSUM_MISMATCH');
  ensure(checksum(s.catalog) === s.catalog_checksum, 'CATALOG_CHECKSUM_MISMATCH');
  ensure(s.catalog.catalog_version === s.catalog_version, 'CATALOG_VERSION_MISMATCH');
  if (options.expectedScenarioVersion)
    ensure(s.scenario_version === options.expectedScenarioVersion, 'SCENARIO_VERSION_MISMATCH');
  if (options.expectedCatalogVersion)
    ensure(s.catalog_version === options.expectedCatalogVersion, 'CATALOG_VERSION_MISMATCH');
  // No main-study loader is enabled in M1/M2, including forged frozen/test material.
  ensure(options.environment !== 'production', 'MAIN_STUDY_NOT_IMPLEMENTED');
  ensure(
    s.purpose !== 'APPROVED_STUDY' && s.catalog.purpose !== 'APPROVED_STUDY',
    'APPROVAL_WORKFLOW_NOT_IMPLEMENTED',
  );
  ensure(
    s.rules.approval_status === 'UNAPPROVED' && s.approval_record_hash === null,
    'APPROVAL_WORKFLOW_NOT_IMPLEMENTED',
  );
  ensure(s.synthetic && s.catalog.synthetic, 'SYNTHETIC_MATERIAL_REQUIRED');
  ensure(s.catalog.purpose === s.purpose, 'MATERIAL_PURPOSE_MISMATCH');
  if (s.purpose === 'TEST_ONLY')
    ensure(options.environment === 'test', 'TEST_FIXTURE_ENVIRONMENT_FORBIDDEN');
  ensure(s.warning.includes('NOT APPROVED FOR MAIN STUDY'), 'DRAFT_WARNING_REQUIRED');
  ensure(
    (s.scenario_id.startsWith('S') ? 'core' : 'probe') === s.experiment_phase,
    'SCENARIO_PHASE_MISMATCH',
  );

  const categories = {
    TRANSPORT: s.catalog.transport,
    ACCOMMODATION: s.catalog.accommodations,
    MEAL: s.catalog.meals,
    ACTIVITY: s.catalog.activities,
  };
  const optionsOnly = Object.values(categories).flat();
  unique(
    [...optionsOnly, ...s.catalog.mandatory_fees].map((o) => o.id),
    'DUPLICATE_CATALOG_ID',
  );
  unique(
    s.slots.map((slot) => slot.slot_id),
    'DUPLICATE_SLOT_ID',
  );
  unique(
    s.slots.map((slot) => String(slot.order)),
    'DUPLICATE_SLOT_ORDER',
  );
  unique(s.required_fee_ids, 'DUPLICATE_REQUIRED_FEE');
  unique(s.private.distractor_ids, 'DUPLICATE_DISTRACTOR');
  const optionIds = new Set(optionsOnly.map((item) => item.id));
  const feeIds = new Set(s.catalog.mandatory_fees.map((fee) => fee.id));
  ensure(
    s.private.distractor_ids.every((id) => optionIds.has(id)),
    'UNKNOWN_DISTRACTOR_REFERENCE',
  );
  ensure(
    s.required_fee_ids.every((id) => feeIds.has(id)),
    'UNKNOWN_REQUIRED_FEE',
  );
  const returnSlots = s.slots.filter((slot) => slot.is_return);
  ensure(
    returnSlots.length === 1 && returnSlots[0]?.kind === 'TRANSPORT' && returnSlots[0].required,
    'RETURN_SLOT_CONFIGURATION_INVALID',
  );
  ensure(
    returnSlots[0]!.order ===
      Math.max(...s.slots.filter((slot) => slot.kind === 'TRANSPORT').map((slot) => slot.order)),
    'RETURN_MUST_BE_FINAL_TRAVEL_SLOT',
  );
  ensure(
    s.slots.some((slot) => slot.kind === 'ACCOMMODATION' && slot.required),
    'ACCOMMODATION_SLOT_REQUIRED',
  );
  ensure(
    s.slots.some((slot) => slot.kind === 'MEAL' && slot.required),
    'MEAL_SLOT_REQUIRED',
  );
  ensure(
    s.family.adults === 2 && s.family.children === 1 && s.family.elders === 1,
    'FAMILY_CONFIGURATION_MISMATCH',
  );
  ensure(s.rules.night_start !== s.rules.night_end, 'NIGHT_INTERVAL_AMBIGUOUS');
  unique(s.rules.required_food_tags, 'DUPLICATE_FOOD_RULE');
  unique(s.rules.prohibited_food_tags, 'DUPLICATE_FOOD_RULE');
  try {
    const start = Temporal.PlainDate.from(s.departure_date);
    const end = Temporal.PlainDate.from(s.return_date);
    const days = start.until(end).days;
    ensure(days >= 0 && days <= 30, 'TRIP_DATE_RANGE_INVALID');
    const deadline = zonedInstant(s.rules.return_deadline, s.timezone);
    ensure(deadline.toPlainDate().equals(end), 'DEADLINE_DATE_MISMATCH');
    for (const slot of s.slots) {
      unique(slot.option_ids, 'DUPLICATE_SLOT_OPTION');
      const kindIds = new Set(categories[slot.kind].map((o) => o.id));
      ensure(
        slot.option_ids.every((id) => kindIds.has(id)),
        'UNKNOWN_OR_WRONG_CATEGORY_REFERENCE',
      );
      const date = Temporal.PlainDate.from(slot.local_date);
      ensure(
        Temporal.PlainDate.compare(date, start) >= 0 && Temporal.PlainDate.compare(date, end) <= 0,
        'SLOT_DATE_OUTSIDE_TRIP',
      );
      ensure(
        slot.kind === 'ACCOMMODATION' ? slot.nights >= 1 : slot.nights === 0,
        'SLOT_NIGHTS_INVALID',
      );
      ensure(slot.kind === 'TRANSPORT' || !slot.is_return, 'RETURN_SLOT_CONFIGURATION_INVALID');
      if (slot.kind === 'ACCOMMODATION')
        ensure(
          Temporal.PlainDate.compare(date.add({ days: slot.nights }), end) <= 0,
          'STAY_DATE_RANGE_INVALID',
        );
    }
    for (const option of s.catalog.transport) {
      const dep = zonedInstant(option.departure_at, s.timezone);
      const arr = zonedInstant(option.arrival_at, s.timezone);
      ensure(arr.epochNanoseconds > dep.epochNanoseconds, 'TRANSPORT_CHRONOLOGY_INVALID');
      ensure(dep.until(arr).total('days') <= 31, 'TRANSPORT_DURATION_UNSUPPORTED');
      ensure(option.price.basis !== 'PER_ROOM_NIGHT', 'PRICE_BASIS_INVALID');
    }
    for (const option of s.catalog.activities) {
      ensure(
        zonedInstant(option.end_at, s.timezone).epochNanoseconds >
          zonedInstant(option.start_at, s.timezone).epochNanoseconds,
        'ACTIVITY_CHRONOLOGY_INVALID',
      );
      ensure(option.price.basis !== 'PER_ROOM_NIGHT', 'PRICE_BASIS_INVALID');
    }
  } catch (error) {
    if (error instanceof FoundationError) throw error;
    throw new FoundationError('TIMESTAMP_OR_TIMEZONE_INVALID');
  }
  for (const room of s.catalog.accommodations)
    ensure(room.price.basis === 'PER_ROOM_NIGHT', 'PRICE_BASIS_INVALID');
  for (const meal of s.catalog.meals) {
    ensure(meal.price.basis !== 'PER_ROOM_NIGHT', 'PRICE_BASIS_INVALID');
    unique(meal.compatible_tags, 'DUPLICATE_FOOD_METADATA');
    unique(meal.prohibited_tags_present, 'DUPLICATE_FOOD_METADATA');
  }
  for (const fee of s.catalog.mandatory_fees) {
    if (fee.scope === 'TRIP') {
      ensure(
        fee.applies_to_item_id === null && s.required_fee_ids.includes(fee.id),
        'TRIP_FEE_CONFIGURATION_INVALID',
      );
      ensure(fee.price.basis !== 'PER_ROOM_NIGHT', 'PRICE_BASIS_INVALID');
    } else {
      ensure(
        fee.applies_to_item_id !== null && optionIds.has(fee.applies_to_item_id),
        'UNKNOWN_FEE_TARGET',
      );
      if (fee.price.basis === 'PER_ROOM_NIGHT')
        ensure(
          s.catalog.accommodations.some((room) => room.id === fee.applies_to_item_id),
          'PRICE_BASIS_INVALID',
        );
    }
  }
  unique(
    s.private.expected_solutions.map((plan) => plan.plan_revision_id),
    'DUPLICATE_REFERENCE_PLAN_ID',
  );
  for (const plan of s.private.expected_solutions) {
    ensure(
      plan.scenario_id === s.scenario_id &&
        plan.scenario_version === s.scenario_version &&
        plan.catalog_checksum === s.catalog_checksum,
      'REFERENCE_PLAN_VERSION_MISMATCH',
    );
    const selections = [
      ...plan.transport.map((choice) => ({ ...choice, kind: 'TRANSPORT' })),
      ...plan.accommodations.map((choice) => ({ ...choice, kind: 'ACCOMMODATION' })),
      ...plan.meals.map((choice) => ({ ...choice, kind: 'MEAL' })),
      ...plan.activities.map((choice) => ({ ...choice, kind: 'ACTIVITY' })),
    ];
    unique(
      selections.map((choice) => choice.slot_id),
      'DUPLICATE_REFERENCE_SELECTION',
    );
    ensure(
      selections.every((choice) =>
        s.slots.some(
          (slot) =>
            slot.slot_id === choice.slot_id &&
            slot.kind === choice.kind &&
            slot.option_ids.includes(choice.option_id),
        ),
      ),
      'UNKNOWN_REFERENCE_PLAN_OPTION',
    );
    unique(plan.acknowledged_fee_ids, 'DUPLICATE_REFERENCE_FEE');
    ensure(
      plan.acknowledged_fee_ids.every((id) => feeIds.has(id)),
      'UNKNOWN_REFERENCE_PLAN_FEE',
    );
  }
  return deepFreeze(envelope);
}

export function publicScenario(scenario: LoadedScenario, mode: Mode) {
  ModeSchema.parse(mode);
  const content = PublicScenarioSchema.strip().parse(scenario.content);
  return deepFreeze({ content, checksum: checksum(content) });
}

export function structuralParameters(scenario: LoadedScenario) {
  const s = scenario.content;
  return {
    scenario_id: s.scenario_id,
    steps: s.slots.length,
    required_selections: s.slots.filter((slot) => slot.required).length,
    alternatives_per_slot: s.slots
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((slot) => slot.option_ids.length),
    transport: s.catalog.transport.length,
    accommodations: s.catalog.accommodations.length,
    meals: s.catalog.meals.length,
    activities: s.catalog.activities.length,
    mandatory_fees: s.catalog.mandatory_fees.length,
    price_components:
      s.catalog.transport.length +
      s.catalog.accommodations.length +
      s.catalog.meals.length +
      s.catalog.activities.length +
      s.catalog.mandatory_fees.length,
    distractors: s.private.distractor_ids.length,
    required_food_tags: s.rules.required_food_tags.length,
    prohibited_food_tags: s.rules.prohibited_food_tags.length,
    accessible_alternatives: s.catalog.accommodations.filter(
      (room) => room.has_lift === true || room.ground_floor_room === true,
    ).length,
    nights: s.slots.filter((slot) => slot.kind === 'ACCOMMODATION').map((slot) => slot.nights),
    scheduling_span_days: Temporal.PlainDate.from(s.departure_date).until(
      Temporal.PlainDate.from(s.return_date),
    ).days,
  };
}
