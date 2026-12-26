# jv’s 58 trips around the sun

A birthday timeline: what the world was up to across one life, on one page.

A spiral draws one lap per year, so every birthday lands on the same spoke. As you scroll the list,
Earth travels along the spiral to the date you are reading.

## Add a moment

Edit `src/data/moments.csv` and add a line. Order does not matter.

```csv
1985-06-14,You,"First guitar, played upside down"
2000-03-10,Computers,Nasdaq peaks,https://en.wikipedia.org/wiki/Dot-com_bubble
```

- Dates can be `1985-06-14`, `1985-06`, `1985`, or a range with a slash.
- The last column is an optional source link (https only).
- Threads: You, Space, Computers, Politics, World, Chicago, Culture. Two are fine: `You/Chicago`.
- A mistake stops the build and names the file and line.

World events are in `src/data/world.csv`. For the next birthday, change `until` in
`src/data/life.ts`, the "Today" line in `moments.csv`, and the last line of `voyager.csv`.

## Let the Sun move

This switch pulls the flat spiral into a corkscrew, because the Sun is moving too. The math is in
`src/core/journey.ts`.

- True to life: the 60 degree tilt, which months Earth is ahead of the Sun, and roughly where
  Mercury, Venus and Mars were.
- Not to scale: the forward distance, which is squashed about 400 times. The page says so.
- Speed is measured against the center of the Milky Way: about 230 km (143 miles) a second.

## Facts that are not events

The "Meanwhile in" panel follows the year you are reading. It compares the year of birth, that year
and the latest figure for healthcare, resources, police and prisons, prices, or
distance travelled.

- The numbers are in `src/data/figures`, one file each, with the source at the top of the file.
- `src/data/topics.ts` decides the wording and the sources shown in the panel.
- A gap is never filled with a guess. The panel shows the newest known figure and its year.
- Distance is worked out from speeds in `src/core/journey.ts`, for the birthday in each year.
- US hospital counts from 2017 on follow new rules, so they carry a star.

## Run it

```sh
npm ci
npm run dev
npm run check                      # format, lint, types, unit tests, build
npx playwright install chromium webkit
npm run e2e                        # desktop, Android and iPhone sizes, with axe
```

## How it works

- **`src/core`**: pure functions for dates, ages, sorting, the spiral and the HTML. No browser APIs.
- **`vite.config.ts`**: writes the whole timeline into `index.html` at build time. The page reads
  fine with JavaScript off.
- **`src/client`**: adds the filter, the facts panel, Voyager's line and motion. No framework, no trackers, no
  requests to other sites. Fonts are bundled.
- **Hosting**: static files on Cloudflare (`npm run deploy`).

## Accessibility

- Threads have a name and an icon, never only a color. The birthday star has the word beside it.
- Motion follows the system's reduced-motion setting, and a Motion switch on the page overrides it.
- Rows slide, but text is never hidden or faded while it waits.
- The spiral repeats what the list says, so screen readers skip it and get the list.

Automated checks (axe) run in light and dark. They do not replace a pass with a real screen reader.

## About the data

Ages show days in the first month, months in the first year, then years. "About" means the date is
too vague to be sure. Voyager distances between known milestones are straight-line estimates. Most
event dates came from general knowledge and have not each been checked against a source.
Most rows link to a page about the event; a few have no link yet.
