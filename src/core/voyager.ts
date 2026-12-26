import { parseCsv } from './csv.ts';
import {
  compareDays,
  dayNumber,
  firstDay,
  parseDate,
  placeOf,
  type Day,
  type When,
} from './dates.ts';

export interface VoyagerPoint {
  day: Day;
  au: number;
  milestone: string;
}

export function parseVoyager(csv: string): VoyagerPoint[] {
  const points = parseCsv(csv, ['date', 'au', 'milestone']).map(({ line, fields }) => {
    const [date = '', distance = '', milestone = ''] = fields;
    const au = Number(distance);
    if (distance === '' || !Number.isFinite(au) || au <= 0) {
      throw new Error(`voyager.csv: line ${String(line)}: "${distance}" is not a distance`);
    }
    return { day: firstDay(parseDate(date)), au, milestone };
  });
  points.forEach((point, i) => {
    const previous = points[i - 1];
    if (previous && compareDays(previous.day, point.day) >= 0) {
      throw new Error('voyager.csv: dates must go forward');
    }
  });
  return points;
}

/** Distance from the Sun in AU, or null before launch. Straight lines between known points. */
export function distanceAt(points: readonly VoyagerPoint[], when: When): number | null {
  const at = dayNumber(placeOf(when.start));
  let previous: VoyagerPoint | undefined;
  for (const point of points) {
    const here = dayNumber(point.day);
    if (at === here) return point.au;
    if (at < here) {
      if (!previous) return null;
      const before = dayNumber(previous.day);
      return previous.au + ((at - before) / (here - before)) * (point.au - previous.au);
    }
    previous = point;
  }
  return previous?.au ?? null;
}
