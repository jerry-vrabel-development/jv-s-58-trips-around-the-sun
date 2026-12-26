import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { life } from '../src/data/life.ts';
import { renderPage } from '../src/core/render.ts';
import { loadTimeline } from '../src/data/load.ts';
import { parseMoments } from '../src/core/timeline.ts';

const { moments, voyager, topics } = loadTimeline();

describe('the real data', () => {
  it('starts with "Born" and ends on the last day', () => {
    expect(moments.at(0)?.age.value).toBe('Born');
    expect(moments.at(-1)?.when.start).toEqual(life.until);
    expect(voyager.at(-1)?.day).toEqual(life.until);
  });
  it('keeps world.csv in date order', () => {
    const file = readFileSync(new URL('../src/data/world.csv', import.meta.url), 'utf8');
    const written = parseMoments(file, life, 'world.csv').map(({ event }) => event);
    const wanted = new Set(written);
    expect(moments.map(({ event }) => event).filter((event) => wanted.has(event))).toEqual(written);
  });
  it('has something for every year of age', () => {
    const ages = new Set(moments.map(({ lived }) => Math.floor(lived)));
    for (let age = 0; age <= 58; age += 1) expect(ages, `age ${String(age)}`).toContain(age);
  });
  it('has no doubled rows', () => {
    const events = moments.map(({ event }) => event);
    expect(new Set(events).size).toBe(events.length);
  });
  it('fills every slot in index.html, with one row per moment', () => {
    const template = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    const html = renderPage(template, life, moments, voyager, topics);
    expect(html).not.toMatch(/<!--\w+-->/);
    expect(html.match(/<li class="row/g)).toHaveLength(moments.length);
    expect(html).toContain('<title>jv’s 58 trips around the sun</title>');
    // Before launch there is no Voyager line, not "0 AU".
    expect(html).not.toMatch(/about 0 AU|NaN|undefined|Infinity/);
  });
});
