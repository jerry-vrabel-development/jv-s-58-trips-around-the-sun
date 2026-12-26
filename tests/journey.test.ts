import { describe, expect, it } from 'vitest';
import {
  blend,
  blendPath,
  carriedMiles,
  helixAt,
  lead,
  milesAt,
  PLANETS,
  secondsYounger,
  squash,
  sunAt,
  writeLarge,
  writeMiles,
  writeSpan,
} from '../src/core/journey.ts';
import { on, pointAt } from '../src/core/spiral.ts';

const planet = (name: string) => {
  const found = PLANETS.find((item) => item.name === name);
  if (!found) throw new Error(name);
  return found;
};

describe('the moving Sun', () => {
  it('is the flat spiral at 0 and the corkscrew at 1', () => {
    expect(blend(on(20.3), 58, 0)).toEqual(pointAt(on(20.3), 58));
    const a = blend(on(20.3), 58, 1);
    const b = helixAt(on(20.3), 58);
    expect(a.x).toBeCloseTo(b.x);
    expect(a.y).toBeCloseTo(b.y);
  });
  it('keeps every birthday on one straight line beside the Sun', () => {
    const gap = (n: number) => {
      const earth = helixAt(on(n), 58);
      const sun = sunAt(n, 58);
      return [earth.x - sun.x, earth.y - sun.y] as const;
    };
    const first = gap(0);
    for (let n = 1; n <= 58; n += 1) {
      expect(gap(n)[0]).toBeCloseTo(first[0]);
      expect(gap(n)[1]).toBeCloseTo(first[1]);
    }
  });
  it('has Earth ahead of the Sun for part of each year and behind for the rest', () => {
    const ahead = Array.from({ length: 12 }, (_, i) => {
      const position = { reach: 0, lap: i / 12 };
      const earth = helixAt(position, 58);
      const sun = sunAt(0, 58);
      return earth.x - sun.x - (earth.y - sun.y) > 0;
    });
    expect(ahead).toContain(true);
    expect(ahead).toContain(false);
  });
  it('draws the line only as far as asked', () => {
    expect(blendPath(0, 58, 1).split('L')).toHaveLength(1);
    expect(blendPath(2, 58, 1).split('L')).toHaveLength(49);
  });
});

describe('planets', () => {
  // Two well known dates check the direction, the starting point and the speed.
  it('lines Venus up with Earth for the transit of June 8, 2004', () => {
    const off = lead(planet('Venus'), 4.436);
    expect(Math.min(off, 1 - off)).toBeLessThan(0.02);
  });
  it('lines Mars up with Earth for its close pass of August 28, 2003', () => {
    const off = lead(planet('Mars'), 3.655);
    expect(Math.min(off, 1 - off)).toBeLessThan(0.05);
  });
});

describe('distance', () => {
  it('adds up to about 260 billion miles in 58 years', () => {
    expect(writeMiles(carriedMiles(58))).toBe('about 260 billion miles');
    expect(writeMiles(carriedMiles(25 / 365))).toBe('about 310 million miles');
    expect(writeMiles(999.6e6)).toBe('about 1 billion miles');
  });
  it('counts 58 laps of the Sun as 58 times around the orbit', () => {
    // A second route to the same answer: the length of the orbit, from its radius.
    const lap = (2 * Math.PI * 149.598e6) / 1.609344;
    expect(milesAt(29.78, 58) / (58 * lap)).toBeCloseTo(1, 2);
  });
  it('makes a year at light speed one light-year', () => {
    expect(milesAt(299_792.458, 1) / 5.8786e12).toBeCloseTo(1, 3);
  });
  it('writes numbers of every size', () => {
    expect([0, 6.77e6, 33.9e9, 999.6e9, 341e12].map(writeLarge)).toEqual([
      '0',
      '6.8 million',
      '34 billion',
      '1 trillion',
      '340 trillion',
    ]);
  });
  it('slows a moving clock by the textbook amount', () => {
    expect(secondsYounger(299_792.458 * 0.6, 1) / (365.2425 * 86_400)).toBeCloseTo(0.2, 6);
    expect(writeSpan(secondsYounger(369, 58))).toBe('23 minutes');
    expect([0, 1, 24, 59.6].map(writeSpan)).toEqual([
      '0 seconds',
      '1 second',
      '24 seconds',
      '1 minute',
    ]);
  });
  it('knows how much the drawing squashes it', () => {
    expect(squash(58)).toBeGreaterThan(350);
    expect(squash(58)).toBeLessThan(450);
  });
});
