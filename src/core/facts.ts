import { parseCsv } from './csv.ts';
import { parseSource } from './timeline.ts';

/** One cell in the facts panel. */
export interface Fact {
  text: string;
  /** The year the figure is really from, when it is not the year asked for. */
  from?: number;
}

export interface Measure {
  label: string;
  /** One per year, starting at the topic's first year. Null when nothing is known yet. */
  values: (Fact | null)[];
}

export interface Change {
  year: number;
  text: string;
  url: string;
}

export interface Topic {
  id: string;
  label: string;
  firstYear: number;
  /** Everything starts at zero in the first year, so there is no point comparing with it. */
  fromZero?: boolean;
  measures: Measure[];
  changes: Change[];
  note: string;
  sources: { name: string; url: string }[];
}

export interface Column {
  label: string;
  /** Which of a measure's values to show. */
  index: number;
  /** The year being read, which stands out. */
  reading: boolean;
}

/** The first year, the year being read and the latest, without showing the same year twice. */
export function columnsFor(topic: Topic, year: number): Column[] {
  const last = (topic.measures[0]?.values.length ?? 1) - 1;
  const index = year - topic.firstYear;
  const columns: Column[] = [];
  if (!topic.fromZero && index !== 0) {
    columns.push({ label: String(topic.firstYear), index: 0, reading: false });
  }
  if (index !== last) columns.push({ label: String(year), index, reading: true });
  columns.push({ label: 'Latest', index: last, reading: index === last });
  return columns;
}

export function parseChanges(csv: string, file: string): Change[] {
  return parseCsv(csv, ['year', 'change', 'source']).map(
    ({ line, fields: [year = '', text = '', source = ''] }) => {
      const url = parseSource(source);
      if (!/^\d{4}$/.test(year) || text === '' || !url) {
        throw new Error(`${file}: line ${String(line)}: needs a year, a change and a source`);
      }
      return { year: Number(year), text, url: url.href };
    },
  );
}
