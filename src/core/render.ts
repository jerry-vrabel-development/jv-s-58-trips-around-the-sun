import { dayNumber, formatDate, formatWhen, isoDate, yearsLived } from './dates.ts';
import { carriedMiles, PLANETS, squash, writeMiles } from './journey.ts';
import { on, pointAt, SIZE, spiralPath } from './spiral.ts';
import { distanceAt, type VoyagerPoint } from './voyager.ts';
import { THREADS, type Life, type Moment, type Thread } from './timeline.ts';
import type { Topic } from './facts.ts';

/** Each thread has its own shape beside its name. Nothing depends on color. */
const ICONS: Record<Thread, string> = {
  You: '<circle cx="8" cy="5" r="3"/><path d="M2.5 14c.5-3.5 2.6-5 5.5-5s5 1.5 5.5 5"/>',
  Space:
    '<circle cx="8" cy="8" r="3.5"/><ellipse cx="8" cy="8" rx="7" ry="2" transform="rotate(-25 8 8)"/>',
  Computers: '<rect x="2" y="2.5" width="12" height="8.5" rx="1"/><path d="M5 14h6M8 11v3"/>',
  Politics: '<path d="M2 6l6-4 6 4zM2 14h12M4 6v8M8 6v8M12 6v8"/>',
  World: '<circle cx="8" cy="8" r="6"/><path d="M2 8h12M8 2c-4 4-4 8 0 12M8 2c4 4 4 8 0 12"/>',
  Chicago: '<path d="M1.5 14h13M3 14V7h3v7M6 14V2h4v12M10 14V5h3v9"/>',
  Culture:
    '<circle cx="4.5" cy="12" r="2"/><circle cx="11.5" cy="10.5" r="2"/><path d="M6.5 12V3.5l7-1.5v8.5"/>',
};

export function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/** A six-pointed star, centered on 0,0. */
function starPath(outer: number, inner: number): string {
  const points = Array.from({ length: 12 }, (_, i) => {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = (i * Math.PI) / 6;
    return `${(radius * Math.sin(angle)).toFixed(1)} ${(-radius * Math.cos(angle)).toFixed(1)}`;
  });
  return `M${points.join('L')}Z`;
}

function icon(thread: Thread): string {
  return `<svg class="icon" viewBox="0 0 16 16" aria-hidden="true">${ICONS[thread]}</svg>`;
}

const SITES: Record<string, string> = {
  'en.wikipedia.org': 'Wikipedia',
  'www.computerhistory.org': 'Computer History Museum',
  'news.usps.com': 'US Postal Service',
  'www.tomshardware.com': "Tom's Hardware",
  'science.nasa.gov': 'NASA',
  'nasa.gov': 'NASA',
  'www.seahawks.com': 'Seattle Seahawks',
  'www.pbs.org': 'PBS News',
  'kffhealthnews.org': 'KFF Health News',
  'www.cms.gov': 'CMS',
  'cookcountyhealth.org': 'Cook County Health',
  'www.dol.gov': 'Labor Department',
  'www.wbez.org': 'WBEZ',
};

/** The hidden words tell screen reader users which of many "Source" links this is. */
function renderSource({ source, event }: Moment): string {
  if (!source) return '';
  const site = SITES[source.hostname] ?? source.hostname.replace(/^www\./, '');
  return `<p class="source"><a href="${escapeHtml(source.href)}">Source: ${escapeHtml(site)}<span class="hidden"> on ${escapeHtml(event)}</span></a></p>`;
}

function renderMoment(moment: Moment, voyager: readonly VoyagerPoint[]): string {
  const { when, age, threads, event, birthday, lived } = moment;
  const time = when.end
    ? `<time datetime="${isoDate(when.start)}">${formatWhen(when)}</time>`
    : `<time datetime="${isoDate(when.start)}">${formatDate(when.start)}</time>`;
  const about = age.approximate ? 'about ' : '';
  const star = birthday
    ? `<p class="star"><svg viewBox="-10 -10 20 20" aria-hidden="true"><path d="${starPath(9.5, 4.6)}"/></svg>Birthday</p>`
    : '';
  const au = distanceAt(voyager, when);
  const probe =
    au === null
      ? ''
      : `<p class="probe">Voyager 1: about ${String(Math.round(au))} AU from the Sun</p>`;
  const carried =
    lived > 0 ? `<p class="carried">Carried ${writeMiles(carriedMiles(lived))} by the Sun</p>` : '';
  return `<li class="row${birthday ? ' birthday' : ''}" data-threads="${threads.join(' ')}" data-lived="${lived.toFixed(4)}"${au === null ? '' : ` data-au="${au.toFixed(1)}"`}>
<p class="age">${about ? `<small>${about}</small>` : ''}<b>${age.value}</b>${age.unit ? ` <span>${age.unit}</span>` : ''}</p>
<div class="body"><p class="when">${time}</p>
<p class="what">${escapeHtml(event)}</p>
<p class="threads">${threads.map((thread) => `<span>${icon(thread)}${thread}</span>`).join(' ')}</p>${star}${probe}${carried}${renderSource(moment)}</div>
</li>`;
}

export function renderList(moments: readonly Moment[], voyager: readonly VoyagerPoint[]): string {
  return moments.map((moment) => renderMoment(moment, voyager)).join('\n');
}

export function renderSpiral(moments: readonly Moment[], life: Life): string {
  const total = totalYears(life);
  // Years from the start of 2000 back to birth, for placing the planets.
  const since2000 = Number(((dayNumber(life.birth) - 10_957) / 365.25).toFixed(3));
  const path = spiralPath(total);
  const marks = moments.map(({ lived, birthday }) => {
    const { x, y } = pointAt(on(lived), total);
    const at = `${x.toFixed(1)} ${y.toFixed(1)}`;
    return birthday
      ? `<path class="mark-star" d="${starPath(7.5, 3.6)}" transform="translate(${at})"/>`
      : `<circle class="mark" r="2.5" transform="translate(${at})"/>`;
  });
  return `<svg class="spiral" viewBox="0 0 ${String(SIZE)} ${String(SIZE)}" aria-hidden="true" data-total="${String(total)}" data-from="${String(since2000)}">
<path class="orbit" pathLength="1" d="${path}"/>
<path class="trail" pathLength="1" d="${path}"/>
${marks.join('')}
<g class="space" display="none">
<path class="axis"/>
${PLANETS.map(({ name }) => `<path class="ring" data-planet="${name}"/>`).join('')}
<circle class="sun" r="7"/>
${PLANETS.map(({ name }) => `<circle class="planet" r="3.2" data-planet="${name}"/>`).join('')}
<text class="sun-label" y="5">Sun</text>
</g>
<g class="earth"><circle r="8"/><circle r="4"/><text y="5" display="none">Earth</text></g>
</svg>`;
}

export function renderFilters(moments: readonly Moment[]): string {
  const option = (value: string, label: string, count: number, checked: boolean): string =>
    `<label><input type="radio" name="thread" value="${value}"${checked ? ' checked' : ''}>${label} <small>${String(count)}</small></label>`;
  return [
    option('', 'All', moments.length, true),
    ...THREADS.map((thread) =>
      option(
        thread,
        `${icon(thread)}${thread}`,
        moments.filter((moment) => moment.threads.includes(thread)).length,
        false,
      ),
    ),
  ].join('\n');
}

export function renderTopics(topics: readonly Topic[]): string {
  return topics
    .map(
      ({ id, label }, i) =>
        `<label><input type="radio" name="topic" value="${id}"${i === 0 ? ' checked' : ''}>${label}</label>`,
    )
    .join('\n');
}

/** Data for the page's own script. `<` is escaped so no text can close the script tag. */
export function renderFacts(topics: readonly Topic[]): string {
  const json = JSON.stringify(topics).replaceAll('<', '\\u003c');
  return `<script type="application/json" id="facts-data">${json}</script>`;
}

export function totalYears(life: Life): number {
  return yearsLived(life.birth, life.until);
}

/** Fill the `<!--name-->` slots in index.html. */
export function renderPage(
  template: string,
  life: Life,
  moments: readonly Moment[],
  voyager: readonly VoyagerPoint[],
  topics: readonly Topic[],
): string {
  const total = totalYears(life);
  const slots: Record<string, string> = {
    trips: String(Math.floor(total)),
    name: escapeHtml(life.name),
    from: formatDate(life.birth),
    until: formatDate(life.until),
    count: String(moments.length),
    spiral: renderSpiral(moments, life),
    squash: String(Math.round(squash(total) / 100) * 100),
    filters: renderFilters(moments),
    topics: renderTopics(topics),
    facts: renderFacts(topics),
    list: renderList(moments, voyager),
  };
  return template.replaceAll(/<!--(\w+)-->/g, (_, key: string) => {
    const value = slots[key];
    if (value === undefined) throw new Error(`index.html asks for an unknown slot: ${key}`);
    return value;
  });
}
