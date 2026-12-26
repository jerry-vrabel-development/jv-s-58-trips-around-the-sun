/**
 * The spiral: one lap around the Sun per year, starting at the top and going clockwise.
 * Every birthday is a whole number of laps, so they all land on the same spoke.
 */
export const SIZE = 400;
const CENTER = SIZE / 2;
const INNER = 54;
const OUTER = 190;
const STEPS = 8;

export interface Position {
  /** Years lived, for how far out. */
  reach: number;
  /** Years lived, for how far round. */
  lap: number;
}

export interface Point {
  x: number;
  y: number;
}

function gap(total: number): number {
  return (OUTER - INNER) / total;
}

export function pointAt({ reach, lap }: Position, total: number): Point {
  const radius = INNER + gap(total) * reach;
  const angle = lap * 2 * Math.PI;
  return { x: CENTER + radius * Math.sin(angle), y: CENTER - radius * Math.cos(angle) };
}

export function on(lived: number): Position {
  return { reach: lived, lap: lived };
}

/** How much of the line's length is behind you after `lived` years, from 0 to 1. */
export function lengthShare(lived: number, total: number): number {
  const length = (t: number): number => INNER * t + (gap(total) * t * t) / 2;
  return length(lived) / length(total);
}

/**
 * The step between two dates, `p` from 0 to 1. A short hop follows the line. A long jump takes
 * the short way round, so skipping 20 years never means 20 spins.
 */
export function glide(from: Position, to: number, p: number): Position {
  const reach = from.reach + (to - from.reach) * p;
  let turn = to - from.lap;
  if (Math.abs(turn) > 1) turn -= Math.round(turn);
  return { reach, lap: from.lap + turn * p };
}

const short = (n: number): string => String(Math.round(n * 10) / 10);

export function spiralPath(total: number): string {
  const start = pointAt(on(0), total);
  let path = `M${short(start.x)} ${short(start.y)}`;
  const count = Math.ceil(total * STEPS);
  for (let i = 1; i <= count; i += 1) {
    const lived = Math.min(i / STEPS, total);
    const { x, y } = pointAt(on(lived), total);
    const radius = short(INNER + gap(total) * (lived - 0.5 / STEPS));
    path += `A${radius} ${radius} 0 0 1 ${short(x)} ${short(y)}`;
  }
  return path;
}
