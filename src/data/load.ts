import { readFileSync } from 'node:fs';
import { parseChanges, type Topic } from '../core/facts.ts';
import { parseSeries, parseSteps, type Series } from '../core/figures.ts';
import { parseMoments, sortMoments, type Moment } from '../core/timeline.ts';
import { parseVoyager, type VoyagerPoint } from '../core/voyager.ts';
import { life } from './life.ts';
import { buildTopics, type FigureData } from './topics.ts';

/** Build-time only: this reads files, so the browser never runs it. */
const read = (file: string): string => readFileSync(new URL(file, import.meta.url), 'utf8');
const series = (name: string): Series => parseSeries(read(`figures/${name}.csv`), `${name}.csv`);

export function loadFigures(): FigureData {
  return {
    gas: series('gas'),
    cpi: series('cpi'),
    wage: series('minimum-wage'),
    stamp: parseSteps(read('figures/stamp.csv'), 'stamp.csv'),
    energy: series('energy'),
    hospitals: series('hospitals'),
    beds: series('hospital-beds'),
    spending: series('health-spending'),
    lifeExpectancy: series('life-expectancy'),
    co2: series('co2'),
    prisonRate: series('imprisonment-rate'),
    privatePrisons: series('private-prisons'),
    swat: series('swat'),
    justiceChanges: parseChanges(read('figures/justice-changes.csv'), 'justice-changes.csv'),
    healthLaws: parseChanges(read('figures/health-laws.csv'), 'health-laws.csv'),
  };
}

export function loadTimeline(): {
  moments: Moment[];
  voyager: VoyagerPoint[];
  topics: Topic[];
} {
  return {
    moments: sortMoments(
      ['world.csv', 'moments.csv'].flatMap((file) => parseMoments(read(file), life, file)),
    ),
    voyager: parseVoyager(read('voyager.csv')),
    topics: buildTopics(loadFigures(), life),
  };
}
