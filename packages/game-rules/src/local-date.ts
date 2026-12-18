/**
 * A calendar date written `YYYY-MM-DD`. Dates in this form sort correctly as strings.
 * Make one with `localDateOf` or `parseLocalDate`.
 */
export type LocalDate = string & { readonly __localDate: never };

const DAY_MS = 86_400_000;

// Instants outside 1970-01-01 to 9999-12-30 are not times a session could complete,
// and beyond year 9999 a date no longer fits `YYYY-MM-DD`. This is 9999-12-31T00:00:00Z.
const END_OF_RANGE_MS = 253_402_214_400_000;

// A caller can spell one zone many ways, so the cache is emptied rather than left to grow.
const MAX_CACHED_FORMATTERS = 1024;
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: unknown): Intl.DateTimeFormat {
  // A zone can arrive from JSON or plain JavaScript as anything. `Intl` reads an absent
  // zone as the host's own, which would date a session by where the server happens to run.
  if (typeof timeZone !== 'string' || timeZone === '') {
    throw new RangeError(`Not a time zone: ${timeZone === '' ? '""' : String(timeZone)}`);
  }
  const cached = formatters.get(timeZone);
  if (cached) return cached;

  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  } catch {
    throw new RangeError(`Unknown time zone: ${JSON.stringify(timeZone)}`);
  }

  if (formatters.size >= MAX_CACHED_FORMATTERS) formatters.clear();
  formatters.set(timeZone, formatter);
  return formatter;
}

/** Whether the runtime knows this IANA time zone. */
export function isValidTimeZone(timeZone: string): boolean {
  try {
    formatterFor(timeZone);
    return true;
  } catch {
    return false;
  }
}

/**
 * The calendar date in `timeZone` at the instant `instantMs` (milliseconds since the epoch).
 *
 * Only `Intl.DateTimeFormat.prototype.format` is used, because it is the one date API that
 * Node and Hermes on both platforms all document (ADR 0005). A DST change needs no special
 * case: the zone's rules decide the date, and no day is assumed to last 24 hours.
 */
export function localDateOf(instantMs: number, timeZone: string): LocalDate {
  if (!Number.isFinite(instantMs) || instantMs < 0 || instantMs >= END_OF_RANGE_MS) {
    throw new RangeError(`Instant out of range: ${String(instantMs)}`);
  }
  // en-US with these options prints month/day/year in ASCII digits on every runtime.
  const formatted = formatterFor(timeZone).format(instantMs);
  const [month, day, year, ...rest] = formatted.match(/\d+/g) ?? [];
  if (month === undefined || day === undefined || year === undefined || rest.length > 0) {
    throw new Error(`Unreadable date ${JSON.stringify(formatted)} for ${timeZone}`);
  }
  return `${year.padStart(4, '0')}-${month.padStart(2, '0')}-${day.padStart(2, '0')}` as LocalDate;
}

/**
 * The calendar date at `instantMs` in `timeZone`, or by the device's own offset from UTC when the
 * runtime doesn't know the zone (ADR 0005). A known zone always wins over the offset.
 */
export function localDateOrOffset(
  instantMs: number,
  timeZone: string,
  utcOffsetMinutes: number,
): LocalDate {
  return isValidTimeZone(timeZone)
    ? localDateOf(instantMs, timeZone)
    : localDateOf(instantMs + utcOffsetMinutes * 60_000, 'UTC');
}

function toEpochDay(date: LocalDate): number {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const day = Number(date.slice(8, 10));
  // `Date.UTC` reads years 0 to 99 as 1900 to 1999; this setter doesn't.
  return new Date(0).setUTCFullYear(year, month - 1, day) / DAY_MS;
}

function fromEpochDay(epochDay: number): LocalDate {
  return new Date(epochDay * DAY_MS).toISOString().slice(0, 10) as LocalDate;
}

/**
 * The first minute at which the date in `timeZone` is later than at `instantMs`: local midnight,
 * or the first minute after it when the clocks jump over it. A day can last 23 or 25 hours.
 */
export function nextDateAt(instantMs: number, timeZone: string): number {
  const today = localDateOf(instantMs, timeZone);
  const minuteMs = 60_000;
  const from = Math.floor(instantMs / minuteMs) * minuteMs;
  // In minutes after `from`: the date at `low` is today's, and at `high` it is later.
  let low = 0;
  let high = 2 * 24 * 60;
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (localDateOf(from + middle * minuteMs, timeZone) > today) high = middle;
    else low = middle;
  }
  return from + high * minuteMs;
}

/** Reads a `YYYY-MM-DD` string, refusing anything that is not a real calendar date. */
export function parseLocalDate(value: string): LocalDate {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const epochDay = toEpochDay(value as LocalDate);
    // The epoch day rolls 02-30 over into March; a real date survives the round trip unchanged.
    if (Number.isInteger(epochDay) && fromEpochDay(epochDay) === value) return value as LocalDate;
  }
  throw new RangeError(`Not a calendar date: ${JSON.stringify(value)}`);
}

/** The date `days` calendar days after `date` (before it, when negative). */
export function addDays(date: LocalDate, days: number): LocalDate {
  if (!Number.isInteger(days)) throw new RangeError(`Not a whole number of days: ${String(days)}`);
  return fromEpochDay(toEpochDay(date) + days);
}

/** Calendar days from `from` to `to`: 1 for consecutive dates, negative when `to` is earlier. */
export function daysBetween(from: LocalDate, to: LocalDate): number {
  return toEpochDay(to) - toEpochDay(from);
}
