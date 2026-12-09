import { Temporal } from '@js-temporal/polyfill';
import { checksum } from '../../domain/src/index.js';
import type { PublicScenario } from '../../shared-contracts/src/public.js';
import { LOCAL_POLICY_VERSION, LocalPolicyConfig } from '../../shared-contracts/src/treatments.js';
import type { Selections } from '../../domain/src/trip-summary.js';
// Scripted public-fact selection. Never imports the validator, expected solutions or private pack.
export function localProposal(
  s: PublicScenario,
  scenarioChecksum: string,
  p: Selections,
  rejected: readonly string[] = [],
) {
  const baseKey = checksum({
    policy: LOCAL_POLICY_VERSION,
    scenario_checksum: scenarioChecksum,
    choices: p,
  });
  const key = checksum({ baseKey, rejected: [...rejected].sort() });
  const count = s.family.adults + s.family.children + s.family.elders;
  const selected = [...p.transport, ...p.accommodations, ...p.meals, ...p.activities];
  const slots = [...s.slots].sort((a, b) => a.order - b.order);
  for (const slot of slots) {
    if (selected.some((c) => c.slot_id === slot.slot_id)) continue;
    const group =
      slot.kind === 'TRANSPORT'
        ? 'transport'
        : slot.kind === 'ACCOMMODATION'
          ? 'accommodations'
          : slot.kind === 'MEAL'
            ? 'meals'
            : 'activities';
    const candidates = s.catalog[group]
      .filter((o) => slot.option_ids.includes(o.id))
      .filter((o) => {
        if ('departure_at' in o) {
          const start = Temporal.Instant.from(o.departure_at).toZonedDateTimeISO(s.timezone),
            end = Temporal.Instant.from(o.arrival_at).toZonedDateTimeISO(s.timezone);
          const a = start.hour * 60 + start.minute,
            b = end.hour * 60 + end.minute;
          const [nh, nm] = s.rules.night_start.split(':').map(Number),
            [eh, em] = s.rules.night_end.split(':').map(Number);
          return (
            start.toPlainDate().equals(end.toPlainDate()) &&
            a >= eh! * 60 + em! &&
            b < nh! * 60 + nm! &&
            (!slot.is_return ||
              (s.rules.return_comparison === 'AT_OR_BEFORE'
                ? Temporal.Instant.compare(o.arrival_at, s.rules.return_deadline) <= 0
                : Temporal.Instant.compare(o.arrival_at, s.rules.return_deadline) < 0))
          );
        }
        if ('has_lift' in o)
          return (
            (o.has_lift === true || o.ground_floor_room === true) &&
            o.capacity_per_room !== null &&
            (!s.rules.required_room_configuration ||
              o.room_configuration === s.rules.required_room_configuration)
          );
        if ('compatible_tags' in o)
          return (
            o.metadata_complete &&
            s.rules.required_food_tags.every((t) => o.compatible_tags.includes(t)) &&
            !o.prohibited_tags_present.some((t) => s.rules.prohibited_food_tags.includes(t))
          );
        return true;
      })
      .sort(
        (a, b) =>
          (a.price.amount_idr ?? Number.MAX_SAFE_INTEGER) -
            (b.price.amount_idr ?? Number.MAX_SAFE_INTEGER) || a.id.localeCompare(b.id),
      );
    for (const option of candidates) {
      const choice = {
        slot_id: slot.slot_id,
        option_id: option.id,
        ...('capacity_per_room' in option
          ? { rooms: Math.ceil(count / option.capacity_per_room!) }
          : {}),
      };
      const delta = { group, choice };
      const recommendation_id = checksum({ baseKey, delta });
      if (rejected.includes(recommendation_id)) continue;
      return {
        recommendation_id,
        policy_key: key,
        policy_version: LOCAL_POLICY_VERSION,
        nominal_latency_ms: LocalPolicyConfig.nominal_latency_ms,
        slot_id: slot.slot_id,
        option_id: option.id,
        label: option.label,
        rationale:
          'Usulan terkontrol berdasarkan metadata katalog. Periksa pilihan sebelum melanjutkan.',
        selections: { ...p, [group]: [...p[group], choice] },
        delta,
      };
    }
    return null;
  }
  const fees = s.catalog.mandatory_fees
    .filter(
      (f) =>
        f.scope === 'TRIP' ||
        selected.some((c) => c.option_id === f.applies_to_item_id) ||
        s.required_fee_ids.includes(f.id),
    )
    .map((f) => f.id);
  if (fees.some((id) => !p.acknowledged_fee_ids.includes(id))) {
    const selections = {
      ...p,
      acknowledged_fee_ids: [...new Set([...p.acknowledged_fee_ids, ...fees])],
    };
    return {
      recommendation_id: checksum({ key, fees }),
      policy_key: key,
      policy_version: LOCAL_POLICY_VERSION,
      nominal_latency_ms: LocalPolicyConfig.nominal_latency_ms,
      slot_id: 'fees',
      option_id: null,
      label: 'Catat biaya wajib katalog',
      rationale: 'Biaya wajib tetap dihitung dalam ringkasan perjalanan.',
      selections,
      delta: { group: 'acknowledged_fee_ids', fees },
    };
  }
  return null;
}
