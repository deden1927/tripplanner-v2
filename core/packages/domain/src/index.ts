import { createHash } from 'node:crypto';
import { Temporal } from '@js-temporal/polyfill';

export type DeepReadonly<T> = T extends readonly (infer U)[]
  ? readonly DeepReadonly<U>[]
  : T extends object
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T;

export function deepFreeze<T>(value: T): DeepReadonly<T> {
  if (value !== null && typeof value === 'object') {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value as DeepReadonly<T>;
}

export function canonicalJson(value: unknown): string {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (typeof value === 'number' && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonicalJson).join(',') + ']';
  if (
    typeof value === 'object' &&
    value !== null &&
    Object.getPrototypeOf(value) === Object.prototype
  ) {
    return (
      '{' +
      Object.keys(value)
        .sort()
        .map(
          (key) =>
            JSON.stringify(key) + ':' + canonicalJson((value as Record<string, unknown>)[key]),
        )
        .join(',') +
      '}'
    );
  }
  throw new Error('NON_CANONICAL_JSON');
}

export function checksum(value: unknown): string {
  return createHash('sha256').update(canonicalJson(value), 'utf8').digest('hex');
}

export function zonedInstant(timestamp: string, timezone: string): Temporal.ZonedDateTime {
  return Temporal.Instant.from(timestamp).toZonedDateTimeISO(timezone);
}

export function overlapsNight(
  departureAt: string,
  arrivalAt: string,
  timezone: string,
  start: string,
  end: string,
  boundary: 'HALF_OPEN' | 'CLOSED',
): boolean {
  const departure = zonedInstant(departureAt, timezone);
  const arrival = zonedInstant(arrivalAt, timezone);
  if (arrival.epochNanoseconds <= departure.epochNanoseconds) throw new Error('INVALID_CHRONOLOGY');
  let date = departure.toPlainDate().subtract({ days: 1 });
  const lastDate = arrival.toPlainDate();
  while (Temporal.PlainDate.compare(date, lastDate) <= 0) {
    const nightStart = date.toZonedDateTime({ timeZone: timezone, plainTime: start });
    const endDate = end <= start ? date.add({ days: 1 }) : date;
    const nightEnd = endDate.toZonedDateTime({ timeZone: timezone, plainTime: end });
    const left =
      departure.epochNanoseconds > nightStart.epochNanoseconds
        ? departure.epochNanoseconds
        : nightStart.epochNanoseconds;
    const right =
      arrival.epochNanoseconds < nightEnd.epochNanoseconds
        ? arrival.epochNanoseconds
        : nightEnd.epochNanoseconds;
    if (boundary === 'CLOSED' ? left <= right : left < right) return true;
    date = date.add({ days: 1 });
  }
  return false;
}

export class FoundationError extends Error {
  constructor(
    public readonly code: string,
    public readonly statusCode = 400,
  ) {
    super(code);
    this.name = 'FoundationError';
  }
}
