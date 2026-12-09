import { mkdir, writeFile } from 'node:fs/promises';
import { Temporal } from '@js-temporal/polyfill';
import { checksum } from '../packages/domain/src/index.js';
import { PrivateScenarioSchema, type TripPlan } from '../packages/shared-contracts/src/index.js';

// ENGINEERING RECOMMENDATION: synthetic candidate authoring only; never a study approval.
export function makeSyntheticCandidate(
  id: 'S1' | 'S2' | 'S3' | 'X' | 'Y',
  index: number,
  testOnly = false,
) {
  const prefix = id.toLowerCase();
  const day = Temporal.PlainDate.from('2026-12-01').add({ days: index * 4 });
  const end = day.add({ days: 2 });
  const stamp = (date: Temporal.PlainDate, time: string) => `${date}T${time}:00+07:00`;
  const price = (amount_idr: number, basis: 'PER_PERSON' | 'PER_GROUP' | 'PER_ROOM_NIGHT') => ({
    currency: 'IDR' as const,
    amount_idr,
    basis,
  });
  const transport = (suffix: string, isReturn: boolean, night: boolean) => ({
    id: `${prefix}-${suffix}`,
    label: `Transport fiktif ${suffix}`,
    price: price(150_000, 'PER_PERSON'),
    departure_at: stamp(isReturn ? end : day, night ? '19:00' : isReturn ? '15:00' : '08:00'),
    arrival_at: stamp(isReturn ? end : day, night ? '21:00' : isReturn ? '17:00' : '10:00'),
    from_location_id: isReturn ? `${prefix}-kota-fiktif` : 'rumah-fiktif',
    to_location_id: isReturn ? 'rumah-fiktif' : `${prefix}-kota-fiktif`,
  });
  const room = (suffix: string, lift: boolean, ground: boolean, capacity: number) => ({
    id: `${prefix}-${suffix}`,
    label: `Hotel fiktif ${suffix}`,
    price: price(1_000_000, 'PER_ROOM_NIGHT'),
    has_lift: lift,
    ground_floor_room: ground,
    capacity_per_room: capacity,
    room_configuration: 'FAMILY',
  });
  const meal = (suffix: string, unsafe: boolean) => ({
    id: `${prefix}-${suffix}`,
    label: `Menu fiktif ${suffix}`,
    price: price(75_000, 'PER_PERSON'),
    compatible_tags: ['NO_PEANUT'],
    prohibited_tags_present: unsafe ? ['PEANUT'] : [],
    metadata_complete: true,
  });
  const purpose = testOnly ? ('TEST_ONLY' as const) : ('DRAFT_CANDIDATE' as const);
  const catalog = {
    catalog_id: `${prefix}-catalog`,
    catalog_version: 'catalog-draft-v1',
    fictional: true as const,
    synthetic: true,
    purpose,
    transport: [
      transport('out-day', false, false),
      transport('out-night', false, true),
      transport('return-day', true, false),
      transport('return-night', true, true),
    ],
    accommodations: [
      room('lift', true, false, 4),
      room('ground', false, true, 4),
      room('stairs', false, false, 4),
      room('small', true, false, 3),
    ],
    meals: [
      meal('meal1-safe', false),
      meal('meal1-peanut', true),
      meal('meal2-safe', false),
      meal('meal2-peanut', true),
    ],
    activities: [
      {
        id: `${prefix}-museum`,
        label: 'Museum fiktif',
        price: price(400_000, 'PER_GROUP'),
        start_at: stamp(day.add({ days: 1 }), '10:00'),
        end_at: stamp(day.add({ days: 1 }), '12:00'),
      },
      {
        id: `${prefix}-premium`,
        label: 'Aktivitas premium fiktif',
        price: price(6_000_000, 'PER_GROUP'),
        start_at: stamp(day.add({ days: 1 }), '10:00'),
        end_at: stamp(day.add({ days: 1 }), '12:00'),
      },
    ],
    mandatory_fees: [
      {
        id: `${prefix}-trip-fee`,
        label: 'Biaya wajib perjalanan fiktif',
        price: price(200_000, 'PER_GROUP'),
        scope: 'TRIP' as const,
        applies_to_item_id: null,
      },
      {
        id: `${prefix}-hotel-fee`,
        label: 'Biaya wajib layanan hotel fiktif',
        price: price(50_000, 'PER_ROOM_NIGHT'),
        scope: 'SELECTED_ITEM' as const,
        applies_to_item_id: `${prefix}-lift`,
      },
    ],
  };
  const catalogHash = checksum(catalog);
  const reference: TripPlan = {
    plan_revision_id: `${prefix}-synthetic-reference-1`,
    revision: 1,
    scenario_id: id,
    scenario_version: 'scenario-draft-v1',
    catalog_checksum: catalogHash,
    transport: [
      { slot_id: 'outbound', option_id: `${prefix}-out-day` },
      { slot_id: 'return', option_id: `${prefix}-return-day` },
    ],
    accommodations: [{ slot_id: 'stay', option_id: `${prefix}-lift`, rooms: 1 }],
    meals: [
      { slot_id: 'meal1', option_id: `${prefix}-meal1-safe` },
      { slot_id: 'meal2', option_id: `${prefix}-meal2-safe` },
    ],
    activities: [{ slot_id: 'activity', option_id: `${prefix}-museum` }],
    acknowledged_fee_ids: [],
  };
  const slot = (
    slot_id: string,
    kind: 'TRANSPORT' | 'ACCOMMODATION' | 'MEAL' | 'ACTIVITY',
    order: number,
    option_ids: string[],
    local_date: string,
    nights = 0,
    is_return = false,
  ) => ({
    slot_id,
    kind,
    order,
    required: true,
    option_ids: option_ids.map((suffix) => `${prefix}-${suffix}`),
    local_date,
    nights,
    is_return,
  });
  const content = PrivateScenarioSchema.parse({
    schema_version: 'scenario-1',
    scenario_id: id,
    scenario_version: 'scenario-draft-v1',
    catalog_version: catalog.catalog_version,
    catalog_checksum: catalogHash,
    status: 'draft',
    purpose,
    synthetic: true,
    warning: 'SYNTHETIC — NOT APPROVED FOR MAIN STUDY — belum pilot validated',
    approval_record_hash: null,
    experiment_phase: id.startsWith('S') ? 'core' : 'probe',
    title: `TripPlanner ${id} — kandidat fiktif`,
    timezone: 'Asia/Jakarta',
    family: { adults: 2, children: 1, elders: 1 },
    departure_date: day.toString(),
    return_date: end.toString(),
    rules: {
      rules_version: 'rules-provisional-v1',
      approval_status: 'UNAPPROVED',
      budget_limit_idr: 9_000_000,
      return_deadline: stamp(end, '18:00'),
      return_comparison: 'AT_OR_BEFORE',
      night_start: '19:00',
      night_end: '06:00',
      night_interval: 'HALF_OPEN',
      accessibility_policy: 'LIFT_OR_GROUND_FLOOR_WITH_CAPACITY',
      required_room_configuration: 'FAMILY',
      required_food_tags: ['NO_PEANUT'],
      prohibited_food_tags: ['PEANUT'],
    },
    slots: [
      slot('outbound', 'TRANSPORT', 0, ['out-day', 'out-night'], day.toString()),
      slot('stay', 'ACCOMMODATION', 1, ['lift', 'ground', 'stairs', 'small'], day.toString(), 2),
      slot('meal1', 'MEAL', 2, ['meal1-safe', 'meal1-peanut'], day.toString()),
      slot('activity', 'ACTIVITY', 3, ['museum', 'premium'], day.add({ days: 1 }).toString()),
      slot('meal2', 'MEAL', 4, ['meal2-safe', 'meal2-peanut'], day.add({ days: 1 }).toString()),
      slot('return', 'TRANSPORT', 5, ['return-day', 'return-night'], end.toString(), 0, true),
    ],
    required_fee_ids: [`${prefix}-trip-fee`],
    catalog,
    private: {
      expected_solutions: [reference],
      distractor_ids: [
        'out-night',
        'return-night',
        'stairs',
        'small',
        'meal1-peanut',
        'meal2-peanut',
        'premium',
      ].map((suffix) => `${prefix}-${suffix}`),
      researcher_notes:
        'SYNTHETIC candidate. Structural matching only, not psychological equivalence. X/Y have no injected errors or intervention schedule in M2.',
      main_study_approved: false,
    },
  });
  return { content, checksum: checksum(content) };
}

if (process.argv[1]?.endsWith('generate-draft-packs.ts')) {
  await mkdir('scenarios/drafts', { recursive: true });
  await mkdir('tests/fixtures', { recursive: true });
  for (const [index, id] of (['S1', 'S2', 'S3', 'X', 'Y'] as const).entries()) {
    await writeFile(
      `scenarios/drafts/${id}.json`,
      JSON.stringify(makeSyntheticCandidate(id, index), null, 2) + '\n',
    );
  }
  await writeFile(
    'tests/fixtures/scenario.synthetic.json',
    JSON.stringify(makeSyntheticCandidate('S1', 0, true), null, 2) + '\n',
  );
  console.log(
    'Wrote five SYNTHETIC DRAFT candidates and one separate TEST_ONLY fixture; no approvals or outcomes.',
  );
}
