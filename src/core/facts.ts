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
  measures: Measure[];
  changes: Change[];
  note: string;
  sources: { name: string; url: string }[];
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
