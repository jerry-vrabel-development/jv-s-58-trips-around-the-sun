/**
 * The same laps, but with the Sun moving around the Milky Way. Earth's circle becomes a corkscrew.
 *
 * True: the orbit's size, the tilt, which months Earth is ahead of the Sun, and roughly where
 * Mercury, Venus and Mars were. Not true: the forward distance, which is squashed to fit.
 */
import { pointAt, type Point, type Position } from './spiral.ts';

/** NASA: 828,000 km an hour around the center of the galaxy. */
export const SUN_KM_PER_SECOND = 230;
const SECONDS_PER_YEAR = 365.2425 * 86_400;
const KM_PER_AU = 149_597_870.7;
const KM_PER_MILE = 1.609344;

/** Earth's orbit on the drawing, and the ends of the Sun's path. */
const RADIUS = 60;
const START: Point = { x: 88, y: 326 };
const END: Point = { x: 314, y: 86 };

const TILT = (60 * Math.PI) / 180;
/** We look from a little to the front, so the circle opens up instead of being edge-on. */
const VIEW = (40 * Math.PI) / 180;
/**
 * Earth's longitude at each birthday, minus the longitude the Sun is heading for (galactic
 * longitude 90 degrees, in Cygnus, is ecliptic longitude 347). At zero Earth is farthest ahead.
 */
const BIRTHDAY_PHASE = ((94.6 - 347) * Math.PI) / 180;

const ALONG = Math.atan2(END.y - START.y, END.x - START.x);

export function sunAt(reach: number, total: number): Point {
  const share = reach / total;
  return {
    x: START.x + (END.x - START.x) * share,
    y: START.y + (END.y - START.y) * share,
  };
}

/** A spot on a tilted circle around the Sun: how far ahead of the Sun, and how far to the side. */
function onOrbit(lap: number, au: number): { ahead: number; aside: number } {
  const phase = lap * 2 * Math.PI + BIRTHDAY_PHASE;
  const forward = Math.cos(phase) * Math.cos(TILT);
  const side = Math.cos(phase) * Math.sin(TILT);
  const depth = -Math.sin(phase);
  return {
    ahead: RADIUS * au * (forward * Math.cos(VIEW) - depth * Math.sin(VIEW)),
    aside: RADIUS * au * side,
  };
}

/** Earth (or another planet, with its distance in AU) on the corkscrew. */
export function helixAt({ reach, lap }: Position, total: number, au = 1): Point {
  const sun = sunAt(reach, total);
  const { ahead, aside } = onOrbit(lap, au);
  return {
    x: sun.x + ahead * Math.cos(ALONG) - aside * Math.sin(ALONG),
    y: sun.y + ahead * Math.sin(ALONG) + aside * Math.cos(ALONG),
  };
}

/** `move` from 0 (flat spiral, Sun still) to 1 (corkscrew, Sun moving). */
export function blend(position: Position, total: number, move: number): Point {
  const flat = pointAt(position, total);
  if (move === 0) return flat;
  const helix = helixAt(position, total);
  return { x: flat.x + (helix.x - flat.x) * move, y: flat.y + (helix.y - flat.y) * move };
}

const short = (n: number): string => n.toFixed(1);

/** The line from birth up to `until`, in short straight steps. */
export function blendPath(until: number, total: number, move: number): string {
  const perLap = 24;
  const points: string[] = [];
  const add = (lived: number): void => {
    const { x, y } = blend({ reach: lived, lap: lived }, total, move);
    points.push(`${short(x)} ${short(y)}`);
  };
  for (let i = 0; i / perLap < until; i += 1) add(i / perLap);
  add(until);
  return `M${points.join('L')}`;
}

export interface Planet {
  name: string;
  /** Average distance from the Sun. */
  au: number;
  /** Mean longitude at the start of 2000 (JPL), and how far it goes in a century, in degrees. */
  start: number;
  perCentury: number;
}

const EARTH: Planet = { name: 'Earth', au: 1, start: 100.464, perCentury: 35_999.373 };
export const PLANETS: readonly Planet[] = [
  { name: 'Mercury', au: 0.387, start: 252.251, perCentury: 149_472.674 },
  { name: 'Venus', au: 0.723, start: 181.98, perCentury: 58_517.816 },
  { name: 'Mars', au: 1.524, start: 355.447, perCentury: 19_140.303 },
];

/** How far round a planet is ahead of Earth, in laps from 0 to 1. Good to a few hundredths. */
export function lead({ start, perCentury }: Planet, yearsSince2000: number): number {
  const century = yearsSince2000 / 100;
  const degrees = start - EARTH.start + (perCentury - EARTH.perCentury) * century;
  return (((degrees / 360) % 1) + 1) % 1;
}

export function carriedMiles(lived: number): number {
  return (lived * SECONDS_PER_YEAR * SUN_KM_PER_SECOND) / KM_PER_MILE;
}

/** "about 310 million miles", to two figures, since the speed is only known that well. */
export function writeMiles(miles: number): string {
  const [size, word] = miles >= 999.5e6 ? [1e9, 'billion'] : [1e6, 'million'];
  const value = Number((miles / size).toPrecision(2));
  return `about ${value.toLocaleString('en-US')} ${word} miles`;
}

/** How many times the forward distance is squashed, compared with the size of the orbit. */
export function squash(total: number): number {
  const auPerYear = (SECONDS_PER_YEAR * SUN_KM_PER_SECOND) / KM_PER_AU;
  const drawn = Math.hypot(END.x - START.x, END.y - START.y) / total;
  return (auPerYear * RADIUS * Math.cos(VIEW)) / drawn;
}
