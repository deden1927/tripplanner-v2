import { createHmac, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { checksum, deepFreeze, FoundationError } from '../../domain/src/index.js';

const AllocationSchema = z.strictObject({
  source: z.literal('docs/07_session_and_counterbalancing.md'),
  status: z.literal('DRAFT'),
  slots: z
    .array(
      z.strictObject({
        slot_id: z.string().regex(/^P\d{2}$/),
        mode_order: z.enum(['ABC', 'ACB', 'BAC', 'BCA', 'CAB', 'CBA']),
        scenario_order: z.string().regex(/^[123]{3}$/),
        probe_template: z.enum(['T1', 'T2', 'T3', 'T4']),
      }),
    )
    .length(30),
});
export const PROBE_TEMPLATES = {
  T1: [
    ['B', 'X'],
    ['C', 'Y'],
  ],
  T2: [
    ['B', 'Y'],
    ['C', 'X'],
  ],
  T3: [
    ['C', 'X'],
    ['B', 'Y'],
  ],
  T4: [
    ['C', 'Y'],
    ['B', 'X'],
  ],
} as const;
export type AllocationSlot = z.infer<typeof AllocationSchema>['slots'][number];
export function verifyAllocation(input: unknown) {
  const parsed = AllocationSchema.parse(input);
  const counts = (values: string[]) =>
    values.reduce<Record<string, number>>((out, key) => {
      out[key] = (out[key] ?? 0) + 1;
      return out;
    }, {});
  const slots = parsed.slots;
  if (
    new Set(slots.map((s) => s.slot_id)).size !== 30 ||
    slots.some((s) => s.scenario_order.split('').sort().join('') !== '123')
  )
    throw new FoundationError('ALLOCATION_INVALID');
  const orders = counts(slots.map((s) => s.mode_order));
  if (Object.keys(orders).length !== 6 || Object.values(orders).some((n) => n !== 5))
    throw new FoundationError('ALLOCATION_UNBALANCED');
  const core = slots.flatMap((s) =>
    [0, 1, 2].map((p) => ({
      mode: s.mode_order[p]!,
      scenario: 'S' + s.scenario_order[p]!,
      period: p + 1,
    })),
  );
  const margins = [
    counts(core.map((t) => `${t.mode}:${t.period}`)),
    counts(core.map((t) => `${t.scenario}:${t.period}`)),
    counts(core.map((t) => `${t.mode}:${t.scenario}`)),
  ];
  if (margins.some((m) => Object.keys(m).length !== 9 || Object.values(m).some((n) => n !== 10)))
    throw new FoundationError('ALLOCATION_UNBALANCED');
  const probes = slots.flatMap((s) =>
    PROBE_TEMPLATES[s.probe_template].map(([mode, variant], p) => ({
      mode,
      variant,
      period: p + 1,
    })),
  );
  const probeOrders = counts(
    slots.map((s) => PROBE_TEMPLATES[s.probe_template].map((t) => t[0]).join('')),
  );
  const modeVariant = counts(probes.map((t) => `${t.mode}:${t.variant}`));
  const variantPeriod = counts(probes.map((t) => `${t.variant}:${t.period}`));
  if (
    probeOrders.BC !== 15 ||
    probeOrders.CB !== 15 ||
    Object.values(modeVariant).some((n) => n !== 15) ||
    variantPeriod['X:1'] !== 16 ||
    variantPeriod['Y:1'] !== 14
  )
    throw new FoundationError('PROBE_ALLOCATION_INVALID');
  return deepFreeze({
    slots,
    allocation_checksum: checksum(slots),
    counts: { orders, margins, probeOrders, modeVariant, variantPeriod },
  });
}
export const RANDOMIZATION_ALGORITHM = 'HMAC_SHA256_COUNTER_FISHER_YATES_V1';
export function permuteSlots(
  slots: readonly AllocationSlot[],
  seedHex = randomBytes(32).toString('hex'),
) {
  if (!/^[0-9a-f]{64}$/.test(seedHex)) throw new FoundationError('RANDOMIZATION_SEED_INVALID');
  const result = slots.map((s) => s.slot_id);
  let counter = 0;
  const word = () =>
    createHmac('sha256', Buffer.from(seedHex, 'hex'))
      .update(String(counter++))
      .digest()
      .readUInt32BE(0);
  for (let i = result.length - 1; i > 0; i--) {
    const range = i + 1,
      limit = Math.floor(2 ** 32 / range) * range;
    let value = word();
    while (value >= limit) value = word();
    const j = value % range;
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return {
    permutation: result,
    seed_hex: seedHex,
    seed_version: 'SEED_256_BIT_V1',
    algorithm: RANDOMIZATION_ALGORITHM,
  };
}
