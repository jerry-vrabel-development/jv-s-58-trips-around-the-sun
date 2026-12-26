import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { parseCsv } from '../src/core/csv.ts';
import { ageAt, formatWhen, parseWhen, yearsLived, type Day } from '../src/core/dates.ts';
import { renderPage } from '../src/core/render.ts';
import { glide, lengthShare, on, pointAt, spiralPath } from '../src/core/spiral.ts';
import { parseMoments, sortMoments, type Life } from '../src/core/timeline.ts';
import { distanceAt, parseVoyager } from '../src/core/voyager.ts';

const birth: Day = { y: 1968, m: 12, d: 26 };
const life: Life = { name: 'Test', birth, until: { y: 2026, m: 12, d: 26 } };
const age = (date: string): string => {
  const { value, unit, approximate } = ageAt(birth, parseWhen(date));
  return `${approximate ? 'about ' : ''}${value} ${unit}`.trim();
};
const moments = (rows: string) =>
  parseMoments(`date,thread,event,source\n${rows}`, life, 'test.csv');

describe('csv', () => {
  it('reads quoted commas and doubled quotes, and skips comments and blank lines', () => {
    const rows = parseCsv('# note\na,b\n\n"x, y","say ""hi"""\r\n', ['a', 'b']);
    expect(rows).toEqual([{ line: 4, fields: ['x, y', 'say "hi"'] }]);
  });
  it.each([
    ['x,y\n1,2', /header/],
    ['a,b\n1,2,3', /line 2: expected 2 columns, found 3/],
    ['a,b\n"1,2', /line 2: a quote/],
  ])('refuses %j', (text, message) => {
    expect(() => parseCsv(text, ['a', 'b'])).toThrow(message);
  });
});

describe('dates', () => {
  it.each([
    ['1968-12-26', 'Born'],
    ['1968-12-27', '1 day old'],
    ['1969-01-25', '30 days old'],
    ['1969-01-26', '1 month old'],
    ['1969-12-25', '11 months old'],
    ['1969-12-26', '1 year old'],
    ['1977-06', '8 years old'],
    ['1980-12', 'about 11 years old'],
    ['1985', 'about 16 years old'],
    ['1968-12', 'about 0 days old'],
    ['1979-01-13/1979-01-14', '10 years old'],
    ['2026-12-26', '58 years old'],
  ])('works out the age on %s', (date, expected) => {
    expect(age(date)).toBe(expected);
  });
  it.each([
    ['1985', '1985'],
    ['1977-06', 'Jun 1977'],
    ['1969-08-15/1969-08-18', 'Aug 15–18, 1969'],
    ['1977-08/1977-09', 'Aug–Sep 1977'],
    ['1979-01-30/1979-02-02', 'Jan 30 – Feb 2, 1979'],
    ['1979-12-30/1980-01-02', 'Dec 30, 1979 – Jan 2, 1980'],
  ])('writes %s as %s', (date, expected) => {
    expect(formatWhen(parseWhen(date))).toBe(expected);
  });
  it.each(['1985-13', '1985-02-29', '85', '1985-06-14/1985-06-01', '1985/1986/1987'])(
    'refuses %s',
    (date) => {
      expect(() => parseWhen(date)).toThrow();
    },
  );
  it('makes every birthday a whole number of years, leap years included', () => {
    for (let n = 0; n <= 58; n += 1) expect(yearsLived(birth, { ...birth, y: 1968 + n })).toBe(n);
  });
});

describe('moments', () => {
  it('sorts by date, with vague dates after dated ones in the same month', () => {
    const sorted = sortMoments(
      moments('1977-08,Space,c\n1978,You,e\n1977-08-16,Culture,b\n1977-01-01,You,a\n1978-02,You,d'),
    );
    expect(sorted.map(({ event }) => event).join('')).toBe('abcde');
  });
  it('stars exact birthdays only', () => {
    const flags = moments('1991-12-26,World,a\n1991-12,World,b\n1991-12-26/1991-12-27,World,c');
    expect(flags.map(({ birthday }) => birthday)).toEqual([true, false, false]);
  });
  it.each([
    ['1985,Art,x', 'test.csv: line 2: "Art" is not a thread'],
    ['1985,You,', 'test.csv: line 2: the event is empty'],
    ['1950,You,x', 'test.csv: line 2: "1950" is outside the timeline'],
    ['2027,You,x', 'test.csv: line 2: "2027" is outside the timeline'],
    ['1985,You,a,b,c', 'test.csv: line 2: expected 4 columns'],
    ['1985,You,a,http://x.org', 'test.csv: line 2: "http://x.org" is not an https:// address'],
    ['1985,You,a,javascript:alert(1)', 'is not an https:// address'],
  ])('names the file and line for %s', (row, message) => {
    expect(() => moments(row)).toThrow(message);
  });
  it('keeps a vague date inside the timeline', () => {
    expect(moments('1968,You,x').at(0)?.lived).toBe(0);
    expect(moments('2026-12,You,x').at(0)?.lived).toBeLessThanOrEqual(58);
  });
});

describe('voyager', () => {
  const points = parseVoyager('date,au,milestone\n1980-01-01,10,a\n1990-01-01,20,b');
  it('is empty before launch, exact at a milestone, between in between, and holds at the end', () => {
    expect(distanceAt(points, parseWhen('1979-12-31'))).toBeNull();
    expect(distanceAt(points, parseWhen('1980-01-01'))).toBe(10);
    expect(distanceAt(points, parseWhen('1985-01-01'))).toBeCloseTo(15, 1);
    expect(distanceAt(points, parseWhen('1995-01-01'))).toBe(20);
  });
  it('refuses a bad distance or dates that go backward', () => {
    expect(() => parseVoyager('date,au,milestone\n1980-01-01,far,a')).toThrow(/line 2/);
    expect(() => parseVoyager('date,au,milestone\n1990-01-01,1,a\n1980-01-01,2,b')).toThrow(
      /forward/,
    );
  });
});

describe('spiral', () => {
  it('puts every birthday straight above the center', () => {
    for (let n = 0; n <= 58; n += 1) {
      const { x, y } = pointAt(on(n), 58);
      expect(x).toBeCloseTo(200);
      expect(y).toBeLessThan(200);
    }
  });
  it('always arrives, and never spins more than one lap', async () => {
    const years = fc.double({ min: 0, max: 58, noNaN: true });
    await fc.assert(
      fc.property(years, years, (from, to) => {
        const end = glide(on(from), to, 1);
        const a = pointAt(end, 58);
        const b = pointAt(on(to), 58);
        expect(a.x).toBeCloseTo(b.x, 5);
        expect(a.y).toBeCloseTo(b.y, 5);
        expect(Math.abs(end.lap - from)).toBeLessThanOrEqual(1 + 1e-9);
      }),
    );
  });
  it('measures the trail from none to all', () => {
    expect(lengthShare(0, 58)).toBe(0);
    expect(lengthShare(58, 58)).toBe(1);
    expect(spiralPath(1).match(/A/g)).toHaveLength(8);
  });
});

describe('page', () => {
  it('keeps text in the facts data from closing its script tag', () => {
    const topic = {
      id: 'x',
      label: 'X',
      firstYear: 1968,
      measures: [],
      changes: [],
      note: '</script><b>',
      sources: [],
    };
    expect(renderPage('<!--facts-->', life, [], [], [topic])).not.toContain('</script><b>');
  });
  it('links a source with a name of its own, and leaves out a missing one', () => {
    const html = renderPage(
      '<!--list-->',
      life,
      moments(
        '1985,You,First,https://en.wikipedia.org/wiki/A\n1986,You,Second,https://www.b.org/?a=1&b=2\n1987,You,Third',
      ),
      [],
      [],
    );
    expect(html).toContain('Source: Wikipedia<span class="hidden"> on First</span>');
    expect(html).toContain('href="https://www.b.org/?a=1&amp;b=2">Source: b.org');
    expect(html.match(/class="source"/g)).toHaveLength(2);
  });
  it('escapes event text and refuses an unknown slot', () => {
    const list = moments('1985,You,<b>Tom & "Jerry"</b>');
    expect(renderPage('<!--list-->', life, list, [], [])).toContain(
      '&lt;b&gt;Tom &amp; &quot;Jerry&quot;&lt;/b&gt;',
    );
    expect(() => renderPage('<!--nope-->', life, [], [], [])).toThrow(/nope/);
  });
});
