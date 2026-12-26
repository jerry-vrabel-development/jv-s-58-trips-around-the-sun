import { parseCsv } from './csv.ts';
import {
  ageAt,
  compareDays,
  firstDay,
  isBirthday,
  lastDay,
  parseWhen,
  placeOf,
  yearsLived,
  type Age,
  type Day,
  type When,
} from './dates.ts';

export const THREADS = [
  'You',
  'Space',
  'Computers',
  'Politics',
  'World',
  'Chicago',
  'Culture',
] as const;
export type Thread = (typeof THREADS)[number];

export interface Life {
  name: string;
  birth: Day;
  /** The last day on the timeline. */
  until: Day;
}

export interface Moment {
  when: When;
  threads: Thread[];
  event: string;
  /** A web page about it, or null. */
  source: URL | null;
  age: Age;
  birthday: boolean;
  /** Years lived; whole numbers are birthdays. */
  lived: number;
}

function isThread(text: string): text is Thread {
  return (THREADS as readonly string[]).includes(text);
}

function parseThreads(text: string): Thread[] {
  return text.split('/').map((part) => {
    if (!isThread(part)) throw new Error(`"${part}" is not a thread (${THREADS.join(', ')})`);
    return part;
  });
}

export function parseSource(text: string): URL | null {
  if (text === '') return null;
  const url = URL.parse(text);
  if (url?.protocol !== 'https:') throw new Error(`"${text}" is not an https:// address`);
  return url;
}

/** Turn one CSV file into moments. Any mistake stops the build and names the line. */
export function parseMoments(csv: string, life: Life, file: string): Moment[] {
  let line = 0;
  try {
    return parseCsv(csv, ['date', 'thread', 'event', 'source'], 1).map((row) => {
      line = row.line;
      const [date = '', thread = '', event = '', source = ''] = row.fields;
      if (event === '') throw new Error('the event is empty');
      const when = parseWhen(date);
      if (
        compareDays(lastDay(when.start), life.birth) < 0 ||
        compareDays(firstDay(when.end ?? when.start), life.until) > 0
      ) {
        throw new Error(`"${date}" is outside the timeline`);
      }
      const place = placeOf(when.start);
      const clamped =
        compareDays(place, life.birth) < 0
          ? life.birth
          : compareDays(place, life.until) > 0
            ? life.until
            : place;
      return {
        when,
        threads: parseThreads(thread),
        event,
        source: parseSource(source),
        age: ageAt(life.birth, when),
        birthday: isBirthday(life.birth, when),
        lived: yearsLived(life.birth, clamped),
      };
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    const where = line > 0 && !reason.startsWith('line ') ? `line ${String(line)}: ` : '';
    throw new Error(`${file}: ${where}${reason}`, { cause: error });
  }
}

/** Oldest first. A date with no day sorts after the dated events in its month or year. */
export function sortMoments(moments: readonly Moment[]): Moment[] {
  return [...moments].sort((a, b) => compareDays(lastDay(a.when.start), lastDay(b.when.start)));
}
