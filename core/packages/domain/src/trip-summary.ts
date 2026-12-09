import type { PublicScenario } from '../../shared-contracts/src/public.js';
import type { TripPlan } from '../../shared-contracts/src/index.js';
export type Selections = Pick<
  TripPlan,
  'transport' | 'accommodations' | 'meals' | 'activities' | 'acknowledged_fee_ids'
>;
export const emptySelections = (): Selections => ({
  transport: [],
  accommodations: [],
  meals: [],
  activities: [],
  acknowledged_fee_ids: [],
});
export function tripCosts(s: PublicScenario, p: Selections) {
  const people = s.family.adults + s.family.children + s.family.elders;
  const choices = [...p.transport, ...p.accommodations, ...p.meals, ...p.activities];
  const options = [
    ...s.catalog.transport,
    ...s.catalog.accommodations,
    ...s.catalog.meals,
    ...s.catalog.activities,
  ];
  const price = (amount: number | null, basis: string, rooms = 1, nights = 1) =>
    amount === null
      ? null
      : amount *
        (basis === 'PER_PERSON' ? people : basis === 'PER_ROOM_NIGHT' ? rooms * nights : 1);
  const rows = choices.map((c) => {
    const o = options.find((x) => x.id === c.option_id)!,
      slot = s.slots.find((x) => x.slot_id === c.slot_id)!;
    return {
      id: o.id,
      label: o.label,
      amount: price(
        o.price.amount_idr,
        o.price.basis,
        'rooms' in c ? Number(c.rooms) : 1,
        slot.nights,
      ),
    };
  });
  for (const fee of s.catalog.mandatory_fees) {
    const selected = choices.find((c) => c.option_id === fee.applies_to_item_id);
    if (fee.scope === 'TRIP' || selected || s.required_fee_ids.includes(fee.id)) {
      const stay = selected && p.accommodations.find((c) => c.option_id === selected.option_id);
      rows.push({
        id: fee.id,
        label: fee.label,
        amount: price(
          fee.price.amount_idr,
          fee.price.basis,
          stay?.rooms ?? 1,
          stay ? s.slots.find((x) => x.slot_id === stay.slot_id)!.nights : 1,
        ),
      });
    }
  }
  return {
    rows,
    total_idr: rows.some((r) => r.amount === null)
      ? null
      : rows.reduce((n, r) => n + (r.amount ?? 0), 0),
  };
}
