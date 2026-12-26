/**
 * Dates here are plain calendar dates, never clock times, so no time zone can move a birthday.
 * A date may stop at the month or the year when that is all we know.
 */
export interface Day {
  y: number;
  m: number;
  d: number;
}

export interface PartialDate {
  y: number;
  m?: number;
  d?: number;
}

export interface When {
  start: PartialDate;
  /** Only for ranges. */
  end?: PartialDate;
}

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;
const DAY_MS = 86_400_000;

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function parseDate(text: string): PartialDate {
  const match = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(text);
  if (!match) throw new Error(`"${text}" is not a date like 1985, 1985-06 or 1985-06-14`);
  const y = Number(match[1]);
  if (match[2] === undefined) return { y };
  const m = Number(match[2]);
  if (m < 1 || m > 12) throw new Error(`"${text}" has no such month`);
  if (match[3] === undefined) return { y, m };
  const d = Number(match[3]);
  if (d < 1 || d > daysInMonth(y, m)) throw new Error(`"${text}" has no such day`);
  return { y, m, d };
}

export function parseWhen(text: string): When {
  const [from = '', to, ...rest] = text.split('/');
  if (rest.length > 0) throw new Error(`"${text}" has more than one slash`);
  const start = parseDate(from);
  if (to === undefined) return { start };
  const end = parseDate(to);
  if (compareDays(lastDay(end), firstDay(start)) < 0) {
    throw new Error(`"${text}" ends before it starts`);
  }
  return { start, end };
}

export function firstDay(date: PartialDate): Day {
  return { y: date.y, m: date.m ?? 1, d: date.d ?? 1 };
}

export function lastDay(date: PartialDate): Day {
  const m = date.m ?? 12;
  return { y: date.y, m, d: date.d ?? daysInMonth(date.y, m) };
}

export function compareDays(a: Day, b: Day): number {
  return a.y - b.y || a.m - b.m || a.d - b.d;
}

/** Whole days since 1970-01-01. */
export function dayNumber(day: Day): number {
  return Math.round(Date.UTC(day.y, day.m - 1, day.d) / DAY_MS);
}

export function fullMonths(from: Day, to: Day): number {
  return (to.y - from.y) * 12 + (to.m - from.m) - (to.d < from.d ? 1 : 0);
}

function ageOn(birth: Day, day: Day): { value: number; unit: 'day' | 'month' | 'year' } {
  const months = fullMonths(birth, day);
  if (months >= 12) return { value: Math.floor(months / 12), unit: 'year' };
  if (months >= 1) return { value: months, unit: 'month' };
  return { value: dayNumber(day) - dayNumber(birth), unit: 'day' };
}

export interface Age {
  /** The number on its own, or "Born". */
  value: string;
  /** "days old", "year old" and so on; empty for "Born". */
  unit: string;
  /** True when the date is too vague to be sure of the age. */
  approximate: boolean;
}

/** Days under one month, months under one year, then years. A range counts from its start. */
export function ageAt(birth: Day, when: When): Age {
  const first = firstDay(when.start);
  const last = lastDay(when.start);
  if (compareDays(first, birth) === 0 && compareDays(last, birth) === 0) {
    return { value: 'Born', unit: '', approximate: false };
  }
  // A vague date can begin before the birth itself, such as "1968-12".
  const from = compareDays(first, birth) < 0 ? birth : first;
  const a = ageOn(birth, from);
  const b = ageOn(birth, last);
  return {
    value: String(a.value),
    unit: `${a.unit}${a.value === 1 ? '' : 's'} old`,
    approximate: a.value !== b.value || a.unit !== b.unit,
  };
}

/** Years lived, where every birthday is a whole number. This drives the spiral. */
export function yearsLived(birth: Day, day: Day): number {
  const years = Math.floor(fullMonths(birth, day) / 12);
  const last = dayNumber({ ...birth, y: birth.y + years });
  const next = dayNumber({ ...birth, y: birth.y + years + 1 });
  return years + (dayNumber(day) - last) / (next - last);
}

/** The middle of a vague date, or the start of an exact one. */
export function placeOf(date: PartialDate): Day {
  if (date.d !== undefined) return firstDay(date);
  if (date.m !== undefined) return { y: date.y, m: date.m, d: 15 };
  return { y: date.y, m: 7, d: 1 };
}

export function isBirthday(birth: Day, when: When): boolean {
  return when.end === undefined && when.start.m === birth.m && when.start.d === birth.d;
}

export function formatDate(date: PartialDate): string {
  if (date.m === undefined) return String(date.y);
  const month = MONTHS[date.m - 1] ?? '';
  return date.d === undefined
    ? `${month} ${String(date.y)}`
    : `${month} ${String(date.d)}, ${String(date.y)}`;
}

export function formatWhen({ start, end }: When): string {
  if (!end) return formatDate(start);
  if (start.y !== end.y || start.m === undefined || end.m === undefined) {
    return `${formatDate(start)} – ${formatDate(end)}`;
  }
  const from = MONTHS[start.m - 1] ?? '';
  const to = MONTHS[end.m - 1] ?? '';
  if (start.d === undefined || end.d === undefined) return `${from}–${to} ${String(end.y)}`;
  if (start.m === end.m) {
    return `${from} ${String(start.d)}–${String(end.d)}, ${String(end.y)}`;
  }
  return `${from} ${String(start.d)} – ${to} ${String(end.d)}, ${String(end.y)}`;
}

/** The machine-readable form for `<time datetime>`. */
export function isoDate(date: PartialDate): string {
  const two = (n: number): string => String(n).padStart(2, '0');
  let text = String(date.y).padStart(4, '0');
  if (date.m !== undefined) text += `-${two(date.m)}`;
  if (date.d !== undefined) text += `-${two(date.d)}`;
  return text;
}
