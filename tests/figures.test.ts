import { describe, expect, it } from 'vitest';
import { columnsFor, parseChanges } from '../src/core/facts.ts';
import { latest, money, parseSeries, parseSteps, priceOn } from '../src/core/figures.ts';
import { life } from '../src/data/life.ts';
import { loadFigures } from '../src/data/load.ts';
import { buildTopics } from '../src/data/topics.ts';

const topics = buildTopics(loadFigures(), life);
const fact = (id: string, label: string, year: number) =>
  topics
    .find((topic) => topic.id === id)
    ?.measures.find((measure) => measure.label.startsWith(label))?.values[year - life.birth.y];

describe('reading figures', () => {
  it('uses the newest known year and never fills a gap with a guess', () => {
    const series = parseSeries('year,value\n1970,10\n1980,20', 'x.csv');
    expect(latest(series, 1969)).toBeNull();
    expect(latest(series, 1979)).toEqual({ year: 1970, value: 10 });
    expect(latest(series, 1999)).toEqual({ year: 1980, value: 20 });
  });
  it('changes a stepped price on the day itself', () => {
    const steps = parseSteps('date,cents\n1971-05-16,8\n1974-03-02,10', 'x.csv');
    expect(priceOn(steps, { y: 1971, m: 5, d: 15 })).toBeNull();
    expect(priceOn(steps, { y: 1974, m: 3, d: 1 })).toBe(8);
    expect(priceOn(steps, { y: 1974, m: 3, d: 2 })).toBe(10);
  });
  it.each(['year,value\n70,1', 'year,value\n1970,none', 'year,value\n1970,1\n1970,2'])(
    'refuses %j',
    (csv) => {
      expect(() => parseSeries(csv, 'x.csv')).toThrow(/x\.csv/);
    },
  );
  it('refuses stepped prices out of order, and a change with no source', () => {
    expect(() => parseSteps('date,cents\n1974-03-02,10\n1971-05-16,8', 'x.csv')).toThrow(/forward/);
    expect(() => parseChanges('year,change,source\n1974,Law,', 'x.csv')).toThrow(/x\.csv: line 2/);
  });
  it('writes money', () => {
    expect([0.34, 0.999, 3.257].map(money)).toEqual(['34¢', '$1.00', '$3.26']);
  });
});

describe('the facts panel', () => {
  it('has one value per year, and a figure by the last year, for every measure', () => {
    for (const { measures } of topics) {
      for (const { label, values } of measures) {
        expect(values, label).toHaveLength(59);
        expect(values.at(-1), label).not.toBeNull();
      }
    }
  });
  it('says which year an older figure is from, and nothing before the first one', () => {
    expect(fact('health', 'Hospitals', 1968)).toEqual({ text: '7,137' });
    expect(fact('health', 'Hospitals', 1981)).toEqual({ text: '6,965', from: 1980 });
    expect(fact('health', 'Health spending', 1969)).toBeNull();
  });
  it('stars hospital numbers from when the counting changed, and not before', () => {
    expect(fact('health', 'Hospitals', 2016)?.text).toBe('5,564');
    expect(fact('health', 'Hospitals', 2017)?.text).toBe('6,210*');
    expect(fact('health', 'Hospital beds', 2026)?.text).toBe('907,000*');
  });
  it('compares prices then and now', () => {
    expect(fact('prices', 'The same', 1968)?.text).toBe('$3.15');
    expect(fact('prices', 'Minutes', 1968)?.text).toBe('13');
    expect(fact('prices', 'Minutes', 2026)).toEqual({ text: '27', from: 2025 });
    expect(fact('prices', 'First-class', 2026)?.text).toBe('82¢');
  });
  it('shows policing figures with their real years', () => {
    expect(fact('justice', 'In prison', 1968)).toBeNull();
    expect(fact('justice', 'SWAT', 2026)).toEqual({ text: '50,000', from: 2005 });
    expect(fact('justice', 'People in private', 2022)).toEqual({ text: '90,873' });
  });
  it('never shows the same year in two columns', () => {
    const labels = (id: string, year: number) => {
      const topic = topics.find((item) => item.id === id);
      if (!topic) throw new Error(id);
      return columnsFor(topic, year).map(({ label, reading }) => (reading ? `[${label}]` : label));
    };
    expect(labels('health', 1968)).toEqual(['[1968]', 'Latest']);
    expect(labels('health', 1985)).toEqual(['1968', '[1985]', 'Latest']);
    expect(labels('health', 2026)).toEqual(['1968', '[Latest]']);
    expect(labels('distance', 1985)).toEqual(['[1985]', 'Latest']);
    expect(labels('distance', 2026)).toEqual(['[Latest]']);
  });
  it('starts every distance at zero and adds up to 58 years', () => {
    expect(fact('distance', 'Around the Sun', 1968)?.text).toBe('0');
    const last = topics
      .find(({ id }) => id === 'distance')
      ?.measures.map(({ values }) => values.at(-1)?.text);
    expect(last).toEqual([
      '390 million',
      '34 billion',
      '260 billion',
      '420 billion',
      '340 trillion',
      '23 minutes',
    ]);
  });
  it('turns energy into gallons', () => {
    expect(fact('resources', 'Energy per person, as', 1979)?.text).toBe('2,920');
    expect(fact('resources', 'Carbon', 1968)?.text).toBe('323');
  });
});
