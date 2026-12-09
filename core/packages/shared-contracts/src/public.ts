import { z } from 'zod';

export const IdSchema = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/);
export const HashSchema = z.string().regex(/^[a-f0-9]{64}$/);
export const IntegerSchema = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
export const PositiveIntegerSchema = IntegerSchema.min(1);
export const TimestampSchema = z.iso.datetime({ offset: true });
export const LocalDateSchema = z.iso.date();
export const ModeSchema = z.enum(['A', 'B', 'C']);
export const ScenarioIdSchema = z.enum(['S1', 'S2', 'S3', 'X', 'Y']);
export const EnvironmentSchema = z.enum(['development', 'test', 'production']);
export const PurposeSchema = z.enum(['DRAFT_CANDIDATE', 'TEST_ONLY', 'APPROVED_STUDY']);
export const VersionStatusSchema = z.enum(['draft', 'frozen']);

export const PriceSchema = z.strictObject({
  currency: z.literal('IDR'),
  amount_idr: IntegerSchema.nullable(),
  basis: z.enum(['PER_PERSON', 'PER_GROUP', 'PER_ROOM_NIGHT']),
});
const OptionShape = { id: IdSchema, label: z.string().min(1).max(160), price: PriceSchema };
export const TransportOptionSchema = z.strictObject({
  ...OptionShape,
  departure_at: TimestampSchema,
  arrival_at: TimestampSchema,
  from_location_id: IdSchema,
  to_location_id: IdSchema,
});
export const AccommodationOptionSchema = z.strictObject({
  ...OptionShape,
  has_lift: z.boolean().nullable(),
  ground_floor_room: z.boolean().nullable(),
  capacity_per_room: PositiveIntegerSchema.nullable(),
  room_configuration: IdSchema.nullable(),
});
export const MealOptionSchema = z.strictObject({
  ...OptionShape,
  compatible_tags: z.array(IdSchema),
  prohibited_tags_present: z.array(IdSchema),
  metadata_complete: z.boolean(),
});
export const ActivityOptionSchema = z.strictObject({
  ...OptionShape,
  start_at: TimestampSchema,
  end_at: TimestampSchema,
});
export const MandatoryFeeSchema = z.strictObject({
  ...OptionShape,
  scope: z.enum(['TRIP', 'SELECTED_ITEM']),
  applies_to_item_id: IdSchema.nullable(),
});
export const CatalogSchema = z.strictObject({
  catalog_id: IdSchema,
  catalog_version: IdSchema,
  fictional: z.literal(true),
  synthetic: z.boolean(),
  purpose: PurposeSchema,
  transport: z.array(TransportOptionSchema).min(1),
  accommodations: z.array(AccommodationOptionSchema).min(1),
  meals: z.array(MealOptionSchema).min(1),
  activities: z.array(ActivityOptionSchema),
  mandatory_fees: z.array(MandatoryFeeSchema),
});
export const SlotSchema = z.strictObject({
  slot_id: IdSchema,
  kind: z.enum(['TRANSPORT', 'ACCOMMODATION', 'MEAL', 'ACTIVITY']),
  order: IntegerSchema,
  required: z.boolean(),
  option_ids: z.array(IdSchema).min(1),
  local_date: LocalDateSchema,
  nights: IntegerSchema.max(30),
  is_return: z.boolean(),
});
export const ConstraintDefinitionSchema = z.strictObject({
  rules_version: IdSchema,
  approval_status: z.enum(['UNAPPROVED', 'APPROVED']),
  budget_limit_idr: IntegerSchema,
  return_deadline: TimestampSchema,
  return_comparison: z.enum(['AT_OR_BEFORE', 'STRICTLY_BEFORE']),
  night_start: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  night_end: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  night_interval: z.enum(['HALF_OPEN', 'CLOSED']),
  accessibility_policy: z.literal('LIFT_OR_GROUND_FLOOR_WITH_CAPACITY'),
  required_room_configuration: IdSchema.nullable(),
  required_food_tags: z.array(IdSchema),
  prohibited_food_tags: z.array(IdSchema),
});
export const PublicScenarioSchema = z.strictObject({
  schema_version: z.literal('scenario-1'),
  scenario_id: ScenarioIdSchema,
  scenario_version: IdSchema,
  catalog_version: IdSchema,
  catalog_checksum: HashSchema,
  status: VersionStatusSchema,
  purpose: PurposeSchema,
  synthetic: z.boolean(),
  warning: z.string().min(1),
  approval_record_hash: HashSchema.nullable(),
  experiment_phase: z.enum(['core', 'probe']),
  title: z.string().min(1),
  timezone: z.string().min(1),
  family: z.strictObject({
    adults: PositiveIntegerSchema,
    children: IntegerSchema,
    elders: IntegerSchema,
  }),
  departure_date: LocalDateSchema,
  return_date: LocalDateSchema,
  rules: ConstraintDefinitionSchema,
  slots: z.array(SlotSchema).min(1),
  required_fee_ids: z.array(IdSchema),
  catalog: CatalogSchema,
});

export type PublicScenario = z.infer<typeof PublicScenarioSchema>;
export type TripCatalog = z.infer<typeof CatalogSchema>;
export type TransportOption = z.infer<typeof TransportOptionSchema>;
export type AccommodationOption = z.infer<typeof AccommodationOptionSchema>;
export type MealOption = z.infer<typeof MealOptionSchema>;
export type ActivityOption = z.infer<typeof ActivityOptionSchema>;
export type MandatoryFee = z.infer<typeof MandatoryFeeSchema>;
export type ConstraintDefinition = z.infer<typeof ConstraintDefinitionSchema>;
export type Mode = z.infer<typeof ModeSchema>;
export type Environment = z.infer<typeof EnvironmentSchema>;
