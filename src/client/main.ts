import { columnsFor, type Topic } from '../core/facts.ts';
import { blend, blendPath, helixAt, lead, PLANETS, sunAt } from '../core/journey.ts';
import { glide, lengthShare, on, type Position } from '../core/spiral.ts';

/**
 * The page is finished HTML before this runs. This adds the filter, the side line, and motion.
 * Text is never hidden or faded while it waits for an animation.
 */
function find<T extends Element>(selector: string, type: new () => T): T {
  const element = document.querySelector(selector);
  if (!(element instanceof type)) throw new Error(`missing ${selector}`);
  return element;
}

const root = document.documentElement;
const list = find('.list', HTMLOListElement);
const rows = [...list.querySelectorAll<HTMLLIElement>('.row')];
const spiral = find('.spiral', SVGSVGElement);
const earth = find('.earth', SVGGElement);
const trail = find('.trail', SVGPathElement);
const flight = find('.flight', SVGSVGElement);
const flightPath = find('.flight path', SVGPathElement);
const form = find('.controls', HTMLFormElement);
const status = find('#status', HTMLParagraphElement);
const motionBox = find('#motion', HTMLInputElement);
const voyagerBox = find('#voyager', HTMLInputElement);
const bar = find('.nowbar i', HTMLElement);
const now = {
  age: find('[data-now=age]', HTMLElement),
  unit: find('[data-now=unit]', HTMLElement),
  full: find('[data-now=full]', HTMLElement),
  year: find('[data-now=year]', HTMLElement),
};
const total = Number(spiral.dataset.total);

// --- Motion: the system setting decides until the visitor picks for themselves.

const MOTION_KEY = 'jvs-58-trips-around-the-sun:motion';
const calm = matchMedia('(prefers-reduced-motion: reduce)');

function savedMotion(): boolean | null {
  try {
    const saved = localStorage.getItem(MOTION_KEY);
    return saved === 'on' ? true : saved === 'off' ? false : null;
  } catch {
    return null; // Storage can be blocked. The switch still works for this visit.
  }
}

let moving = false;
function setMotion(value: boolean): void {
  moving = value;
  motionBox.checked = value;
  root.dataset.motion = value ? 'on' : 'off';
  if (!value) finishGlide();
}

// --- Where you are: the row at the reading line moves Earth along the spiral.

let shown = rows;
let current: HTMLLIElement | undefined;
let place: Position = on(0);
let target = 0;
let frame = 0;

const orbit = find('.orbit', SVGPathElement);
const flatLine = orbit.getAttribute('d') ?? '';
const space = find('.space', SVGGElement);
const sunBox = find('#sun', HTMLInputElement);
const sunLabel = find('.sun-label', SVGTextElement);
const earthLabel = find('.earth text', SVGTextElement);
const marks = [...spiral.querySelectorAll('.mark, .mark-star')];
const since2000 = Number(spiral.dataset.from);
/** 0 with the Sun still, 1 with it moving, and between the two while the spiral pulls out. */
let move = 0;

const at = ({ x, y }: { x: number; y: number }): string =>
  `translate(${x.toFixed(2)} ${y.toFixed(2)})`;

function draw(): void {
  earth.setAttribute('transform', at(blend(place, total, move)));
  if (move === 0) {
    trail.style.strokeDasharray = `${lengthShare(place.reach, total).toFixed(5)} 2`;
    return;
  }
  trail.style.strokeDasharray = 'none';
  trail.setAttribute('d', blendPath(place.reach, total, move));
  if (move < 1) return;
  const sun = sunAt(place.reach, total);
  space.querySelector('.sun')?.setAttribute('transform', at(sun));
  // Each name goes on the side away from the other, so they never collide.
  const side = helixAt(place, total).x < sun.x ? -1 : 1;
  for (const [label, way] of [
    [sunLabel, -side],
    [earthLabel, side],
  ] as const) {
    label.setAttribute('x', String(way * 13));
    label.setAttribute('text-anchor', way < 0 ? 'end' : 'start');
  }
  sunLabel.setAttribute('transform', at(sun));
  for (const planet of PLANETS) {
    const own = (kind: string): Element | null =>
      space.querySelector(`.${kind}[data-planet=${planet.name}]`);
    // Placed for the date you are heading to, so a long jump does not whirl Mercury around.
    const lap = place.lap + lead(planet, since2000 + target);
    own('planet')?.setAttribute('transform', at(helixAt({ ...place, lap }, total, planet.au)));
    const ring = Array.from({ length: 49 }, (_, i) => {
      const { x, y } = helixAt({ ...place, lap: i / 48 }, total, planet.au);
      return `${x.toFixed(1)} ${y.toFixed(1)}`;
    });
    own('ring')?.setAttribute('d', `M${ring.join('L')}Z`);
  }
}

/** Everything that only changes when the spiral changes shape. */
function drawShape(): void {
  const still = move === 0;
  orbit.setAttribute('d', still ? flatLine : blendPath(total, total, move));
  if (still) trail.setAttribute('d', flatLine);
  marks.forEach((mark, i) => {
    mark.setAttribute('transform', at(blend(on(Number(rows[i]?.dataset.lived)), total, move)));
  });
  space.toggleAttribute('display', false);
  if (move < 1) space.setAttribute('display', 'none');
  if (move < 1) earthLabel.setAttribute('display', 'none');
  else earthLabel.removeAttribute('display');
  draw();
}

let shapeFrame = 0;
function setSun(on: boolean): void {
  const goal = on ? 1 : 0;
  // Every row grows by a line. Hold the row being read where it is on screen.
  const before = current?.getBoundingClientRect().top ?? 0;
  list.classList.toggle('with-sun', on);
  spiral.parentElement?.classList.toggle('sun-moves', on);
  find('#sun-note', HTMLElement).hidden = !on;
  find('#still-note', HTMLElement).hidden = on;
  if (current && before > 0 && before < innerHeight && current !== rows[0]) {
    scrollBy({ top: current.getBoundingClientRect().top - before, behavior: 'instant' });
  }
  cancelAnimationFrame(shapeFrame);
  if (!moving) {
    move = goal;
    drawShape();
    return;
  }
  const from = move;
  const began = performance.now();
  const step = (time: number): void => {
    // Switching Motion off part way through finishes at once.
    const p = moving ? Math.min(1, Math.max(0, (time - began) / 1500)) : 1;
    const eased = p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2;
    move = p === 1 ? goal : from + (goal - from) * eased;
    drawShape();
    if (p < 1) shapeFrame = requestAnimationFrame(step);
  };
  shapeFrame = requestAnimationFrame(step);
}

{
  const from = sunAt(0, total);
  const to = sunAt(total, total);
  space
    .querySelector('.axis')
    ?.setAttribute('d', `M${String(from.x)} ${String(from.y)}L${String(to.x)} ${String(to.y)}`);
}
sunBox.addEventListener('change', () => {
  setSun(sunBox.checked);
});

function finishGlide(): void {
  cancelAnimationFrame(frame);
  place = on(target);
  draw();
}

function goTo(lived: number): void {
  target = lived;
  cancelAnimationFrame(frame);
  if (!moving) {
    finishGlide();
    return;
  }
  const from = place;
  const began = performance.now();
  const step = (time: number): void => {
    const p = Math.min(1, Math.max(0, (time - began) / 650));
    place = glide(from, lived, 1 - (1 - p) ** 3);
    draw();
    if (p < 1) frame = requestAnimationFrame(step);
    else finishGlide();
  };
  frame = requestAnimationFrame(step);
}

/** The reading line slides from the top of the window to the bottom, so both ends are reachable. */
function rowAtLine(): HTMLLIElement | undefined {
  const start = list.getBoundingClientRect().top + scrollY;
  const from = Math.max(0, start - innerHeight * 0.4);
  const reach = root.scrollHeight - innerHeight - from;
  const progress = reach <= 0 ? 0 : Math.min(1, Math.max(0, (scrollY - from) / reach));
  const line = innerHeight * (0.4 + 0.6 * progress ** 4);
  let low = 0;
  let high = shown.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    const top = shown[middle]?.getBoundingClientRect().top ?? 0;
    if (top <= line) low = middle;
    else high = middle - 1;
  }
  return shown[low];
}

function follow(): void {
  const row = rowAtLine();
  if (!row || row === current) return;
  current?.classList.remove('here');
  row.classList.add('here');
  current = row;
  const lived = Number(row.dataset.lived);
  const age = row.querySelector('.age b')?.textContent ?? '';
  const unit = row.querySelector('.age span')?.textContent ?? '';
  now.age.textContent = age;
  now.unit.textContent = unit;
  now.full.textContent = `${age} ${unit}`.trim();
  const year = row.querySelector('time')?.dateTime.slice(0, 4) ?? '';
  now.year.textContent = year;
  if (Number(year) !== factsYear) drawFacts(Number(year));
  bar.style.transform = `scaleX(${(lived / total).toFixed(4)})`;
  goTo(lived);
}

let queued = false;
function queueFollow(): void {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    follow();
  });
}

// --- Voyager's line, drawn beside the rows that are showing.

function drawFlight(): void {
  if (!voyagerBox.checked) return;
  const box = list.getBoundingClientRect();
  const width = flight.getBoundingClientRect().width;
  const points = shown.flatMap((row) => {
    if (row.dataset.au === undefined) return [];
    const { top, height } = row.getBoundingClientRect();
    const x = 6 + (Number(row.dataset.au) / 175) * (width - 12);
    return [`${x.toFixed(1)} ${(top - box.top + height / 2).toFixed(1)}`];
  });
  flight.setAttribute('height', String(Math.round(box.height)));
  flightPath.setAttribute('d', points.length > 0 ? `M${points.join('L')}` : '');
}

// --- The facts panel: when you were born, the year you are reading, and the latest figure.

const facts = find('.facts', HTMLElement);
const factsToggle = find('#facts-toggle', HTMLButtonElement);
const factsBody = find('#facts-body', HTMLElement);
const factsRows = find('#facts-rows', HTMLTableSectionElement);
const byId = (id: string): HTMLElement => find(`#${id}`, HTMLElement);
// Our own build wrote this, in this shape, into this same page.
const topics = JSON.parse(byId('facts-data').textContent) as Topic[];
let factsYear = 0;

function link(url: string, text: string): HTMLAnchorElement {
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.textContent = text;
  return anchor;
}

function drawFacts(year: number): void {
  factsYear = year;
  const chosen = facts.querySelector<HTMLInputElement>('[name=topic]:checked')?.value;
  const topic = topics.find(({ id }) => id === chosen);
  if (!topic) return;
  const columns = columnsFor(topic, year);
  byId('facts-year').textContent = String(year);
  byId('facts-caption').textContent =
    `${topic.label}: ${columns.map(({ label }) => label).join(', ')}`;
  byId('facts-columns').replaceChildren(
    document.createElement('td'),
    ...columns.map(({ label, reading }) => {
      const head = document.createElement('th');
      head.scope = 'col';
      head.textContent = label;
      head.classList.toggle('reading', reading);
      return head;
    }),
  );
  factsRows.replaceChildren(
    ...topic.measures.map(({ label, values }) => {
      const row = document.createElement('tr');
      const head = document.createElement('th');
      head.scope = 'row';
      head.textContent = label;
      const cells = columns.map(({ index, reading }) => {
        const value = values[index];
        const cell = document.createElement('td');
        cell.classList.toggle('reading', reading);
        cell.textContent = value ? value.text : 'No figure';
        if (value?.from !== undefined) {
          const from = document.createElement('small');
          from.textContent = `from ${String(value.from)}`;
          cell.append(from);
        }
        return cell;
      });
      row.append(head, ...cells);
      return row;
    }),
  );
  // Restart the small slide on the year being read. It only runs when Motion is on.
  factsRows.classList.remove('fresh');
  factsRows.getBoundingClientRect();
  factsRows.classList.add('fresh');

  const changeYear = topic.changes.findLast((item) => item.year <= year)?.year;
  const changes = topic.changes.filter((item) => item.year === changeYear);
  const changeLine = byId('facts-change');
  changeLine.hidden = changeYear === undefined;
  const when = changeYear === year ? 'This year' : `Last big change, ${String(changeYear)}`;
  changeLine.replaceChildren(
    `${when}: `,
    ...changes.flatMap(({ url, text }, i) => [i === 0 ? '' : '; ', link(url, text)]),
  );
  byId('facts-note').textContent = topic.note;
  byId('facts-sources').replaceChildren(
    'Sources: ',
    ...topic.sources.flatMap(({ name, url }, i) => [i === 0 ? '' : ', ', link(url, name)]),
  );
}

function openFacts(open: boolean): void {
  factsToggle.setAttribute('aria-expanded', String(open));
  factsBody.hidden = !open;
}

factsToggle.addEventListener('click', () => {
  openFacts(factsToggle.getAttribute('aria-expanded') === 'false');
});
facts.addEventListener('change', () => {
  drawFacts(factsYear);
});

// --- The filter.

function applyFilter(thread: string): void {
  shown = rows.filter(
    (row) => thread === '' || (row.dataset.threads ?? '').split(' ').includes(thread),
  );
  const keep = new Set(shown);
  for (const row of rows) row.hidden = !keep.has(row);
  const all = String(rows.length);
  status.textContent =
    thread === ''
      ? `Showing all ${all} moments.`
      : `Showing ${String(shown.length)} of ${all} moments: ${thread}.`;
  drawFlight();
  follow();
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
});
form.addEventListener('change', (event) => {
  const input = event.target;
  if (!(input instanceof HTMLInputElement)) return;
  if (input === motionBox) {
    setMotion(input.checked);
    try {
      localStorage.setItem(MOTION_KEY, input.checked ? 'on' : 'off');
    } catch {
      // Not saved, and that is fine: see savedMotion.
    }
  } else if (input === voyagerBox) {
    list.classList.toggle('with-voyager', input.checked);
    flight.toggleAttribute('hidden', !input.checked);
    drawFlight();
  } else applyFilter(input.value);
});
calm.addEventListener('change', () => {
  if (savedMotion() === null) setMotion(!calm.matches);
});

// --- Rows slide into place once, the first time they are seen.

const arrivals = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('in');
      arrivals.unobserve(entry.target);
    }
  },
  { rootMargin: '0px 0px -8% 0px' },
);

form.reset(); // Browsers can restore old choices on reload. Start from what the page shows.
form.hidden = false;
sunBox.checked = false;
find('.sun-switch', HTMLElement).hidden = false;
facts.hidden = false;
root.classList.add('has-facts');
for (const input of facts.querySelectorAll('input')) input.checked = input.defaultChecked;
openFacts(false);
setMotion(savedMotion() ?? !calm.matches);
for (const row of rows) arrivals.observe(row);
new ResizeObserver(() => {
  drawFlight();
  queueFollow();
}).observe(list);
addEventListener('scroll', queueFollow, { passive: true });
addEventListener('resize', queueFollow);
follow();
