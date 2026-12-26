import type { Life } from '../core/timeline.ts';

/** Next birthday: move `until` on a year and change the "Today" line in moments.csv. */
export const life: Life = {
  name: 'Jerry',
  birth: { y: 1968, m: 12, d: 26 },
  until: { y: 2026, m: 12, d: 26 },
};
