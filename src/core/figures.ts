import { parseCsv } from './csv.ts';
import { compareDays, firstDay, parseDate, type Day } from './dates.ts';

/** One figure per year, for the years we have a source for. */
export type Series = readonly { year: number; value: number }[];

/** A price that changes on known days, such as a stamp. */
export type Steps = readonly { from: Day; value: number }[];

function readNumber(text: string, where: string): number {
  const value = Number(text);
  if (text === '' || !Number.isFinite(value) || value <= 0) {
    throw new Error(`${where}: "${text}" is not a figure`);
  }
  return value;
}

export function parseSeries(csv: string, file: string): Series {
  const series = parseCsv(csv, ['year', 'value']).map(
    ({ line, fields: [year = '', value = ''] }) => {
      const where = `${file}: line ${String(line)}`;
      if (!/^\d{4}$/.test(year)) throw new Error(`${where}: "${year}" is not a year`);
      return { year: Number(year), value: readNumber(value, where) };
    },
  );
  series.forEach(({ year }, i) => {
    const previous = series[i - 1];
    if (previous && previous.year >= year) throw new Error(`${file}: years must go forward`);
  });
  return series;
}

export function parseSteps(csv: string, file: string): Steps {
  const steps = parseCsv(csv, ['date', 'cents']).map(
    ({ line, fields: [date = '', cents = ''] }) => ({
      from: firstDay(parseDate(date)),
      value: readNumber(cents, `${file}: line ${String(line)}`),
    }),
  );
  steps.forEach(({ from }, i) => {
    const previous = steps[i - 1];
    if (previous && compareDays(previous.from, from) >= 0) {
      throw new Error(`${file}: dates must go forward`);
    }
  });
  return steps;
}

/** The newest figure up to that year. Never a guess between two years. */
export function latest(series: Series, year: number): { year: number; value: number } | null {
  return series.findLast((point) => point.year <= year) ?? null;
}

export function priceOn(steps: Steps, day: Day): number | null {
  return steps.findLast(({ from }) => compareDays(from, day) <= 0)?.value ?? null;
}

export function money(dollars: number): string {
  if (dollars < 0.995) return `${String(Math.round(dollars * 100))}¢`;
  return `$${dollars.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function whole(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}
