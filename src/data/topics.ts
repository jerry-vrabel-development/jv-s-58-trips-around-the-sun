import type { Change, Fact, Measure, Topic } from '../core/facts.ts';
import { latest, money, priceOn, whole, type Series, type Steps } from '../core/figures.ts';
import {
  EARTH_KM_PER_SECOND,
  GLOW_KM_PER_SECOND,
  LIGHT_KM_PER_SECOND,
  milesAt,
  secondsYounger,
  SPIN_KM_PER_SECOND,
  SUN_KM_PER_SECOND,
  writeLarge,
  writeSpan,
} from '../core/journey.ts';
import type { Life } from '../core/timeline.ts';

export interface FigureData {
  gas: Series;
  cpi: Series;
  wage: Series;
  stamp: Steps;
  energy: Series;
  hospitals: Series;
  beds: Series;
  spending: Series;
  lifeExpectancy: Series;
  co2: Series;
  healthLaws: Change[];
  prisonRate: Series;
  privatePrisons: Series;
  swat: Series;
  justiceChanges: Change[];
}

/** The first survey year under the American Hospital Association's new way of counting. */
const HOSPITAL_COUNT_CHANGED = 2017;
/** Rough heat in a gallon of gas, to turn Btu into something you can picture. */
const BTU_PER_GALLON = 120_000;

export function buildTopics(data: FigureData, life: Life): Topic[] {
  const firstYear = life.birth.y;
  const years = Array.from({ length: life.until.y - firstYear + 1 }, (_, i) => firstYear + i);

  /** The newest figure up to each year, marked when it is older than that year. */
  const measure = (
    label: string,
    series: Series,
    write: (value: number, year: number) => string,
  ): Measure => ({
    label,
    values: years.map((year): Fact | null => {
      const point = latest(series, year);
      if (!point) return null;
      const text = write(point.value, point.year);
      return point.year === year ? { text } : { text, from: point.year };
    }),
  });

  const base = data.cpi.at(-1);
  if (!base) throw new Error('cpi.csv is empty');
  const inToday = (series: Series): Series =>
    series.flatMap(({ year, value }) => {
      const then = data.cpi.find((point) => point.year === year);
      return then ? [{ year, value: (value * base.value) / then.value }] : [];
    });
  const minutes: Series = data.gas.flatMap(({ year, value }) => {
    const pay = latest(data.wage, year);
    return pay ? [{ year, value: (value / pay.value) * 60 }] : [];
  });
  const dollars = (value: number): string => `$${whole(value)}`;
  const recount = (text: string, year: number): string =>
    year >= HOSPITAL_COUNT_CHANGED ? `${text}*` : text;
  /** Worked out for the birthday in each year, so the first year is zero. */
  const byBirthday = (label: string, write: (age: number) => string): Measure => ({
    label,
    values: years.map((year) => ({ text: write(year - firstYear) })),
  });
  const miles = (label: string, kmPerSecond: number): Measure =>
    byBirthday(`${label}, miles`, (age) => writeLarge(milesAt(kmPerSecond, age)));
  const today = `in ${String(base.year)} dollars`;

  return [
    {
      id: 'health',
      label: 'Healthcare',
      firstYear,
      measures: [
        measure('Hospitals', data.hospitals, (value, year) => recount(whole(value), year)),
        measure('Hospital beds', data.beds, (value, year) =>
          recount(`${whole(value / 1000)},000`, year),
        ),
        measure('Health spending per person', data.spending, dollars),
        measure(`The same, ${today}`, inToday(data.spending), dollars),
        measure('Life expectancy at birth', data.lifeExpectancy, (value) => value.toFixed(1)),
      ],
      changes: data.healthLaws,
      note: `US figures. *The American Hospital Association changed what it counts in ${String(HOSPITAL_COUNT_CHANGED)}, so do not compare starred numbers with earlier ones. Spending covers all payers, including insurance and government.`,
      sources: [
        { name: 'CDC, hospitals', url: 'https://www.cdc.gov/nchs/data/hus/2017/089.pdf' },
        {
          name: 'American Hospital Association',
          url: 'https://www.aha.org/statistics/fast-facts-us-hospitals',
        },
        { name: 'CDC, spending', url: 'https://www.cdc.gov/nchs/data/hus/2020-2021/HExpGDP.pdf' },
        {
          name: 'CMS',
          url: 'https://www.cms.gov/data-research/statistics-trends-and-reports/national-health-expenditure-data/historical',
        },
        { name: 'World Bank, via FRED', url: 'https://fred.stlouisfed.org/data/SPDYNLE00INUSA' },
      ],
    },
    {
      id: 'resources',
      label: 'Resources',
      firstYear,
      measures: [
        measure('Energy per person, as gallons of gas a year', data.energy, (value) =>
          whole(Math.round((value * 1_000_000) / BTU_PER_GALLON / 10) * 10),
        ),
        measure('Energy per person, million Btu', data.energy, whole),
        measure('Carbon dioxide in the air, parts per million', data.co2, whole),
      ],
      changes: [],
      note: `Energy is everything used in the US, including homes, travel, factories and offices, shared out evenly. It is an average, not anyone's own use. A gallon of gas holds about ${whole(BTU_PER_GALLON)} Btu. Carbon dioxide is the yearly average at Mauna Loa, Hawaii.`,
      sources: [
        {
          name: 'EIA, Monthly Energy Review, table 1.7',
          url: 'https://www.eia.gov/totalenergy/data/browser/index.php?tbl=T01.07',
        },
        { name: 'NOAA', url: 'https://gml.noaa.gov/ccgg/trends/' },
      ],
    },
    {
      id: 'justice',
      label: 'Police and prisons',
      firstYear,
      measures: [
        measure('In prison, per 100,000 people', data.prisonRate, whole),
        measure('People in private prisons', data.privatePrisons, whole),
        measure('SWAT deployments a year (estimate)', data.swat, whole),
      ],
      changes: data.justiceChanges,
      note: 'The prison rate counts people sentenced to more than a year in state or federal prison, not local jails. Private prisons held about 8% of prisoners in both 2000 and 2022; those numbers leave out immigration detention. The SWAT numbers are estimates by criminologist Peter Kraska, and the newest here is from 2005. The military reports passing $7.6 billion of gear to police since 1990, counted at the price it first paid.',
      sources: [
        { name: 'Bureau of Justice Statistics', url: 'https://bjs.ojp.gov/document/p23st.pdf' },
        {
          name: 'Sentencing Project, prison rate',
          url: 'https://www.sentencingproject.org/app/uploads/2026/04/Mass-Incarceration-Trends.pdf',
        },
        {
          name: 'Sentencing Project, private prisons',
          url: 'https://www.sentencingproject.org/reports/private-prisons-in-the-united-states/',
        },
        {
          name: 'The American Interest, on SWAT',
          url: 'https://www.the-american-interest.com/2013/10/10/swatted-the-militarization-of-americas-police/',
        },
        {
          name: 'Defense Logistics Agency',
          url: 'https://www.dla.mil/Disposition-Services/Offers/Law-Enforcement/Program-FAQs/',
        },
      ],
    },
    {
      id: 'prices',
      label: 'Prices',
      firstYear,
      measures: [
        measure('Gallon of gas', data.gas, money),
        measure(`The same, ${today}`, inToday(data.gas), money),
        measure('Minutes of minimum-wage work to buy it', minutes, whole),
        {
          label: 'First-class stamp, end of year',
          values: years.map((year) => {
            const cents = priceOn(data.stamp, { y: year, m: 12, d: 31 });
            return cents === null ? null : { text: `${whole(cents)}¢` };
          }),
        },
        measure('Federal minimum wage', data.wage, money),
      ],
      changes: [],
      note: 'Gas is the US yearly average for regular. The minimum wage is the federal rate on January 1; many states, Illinois included, now pay more.',
      sources: [
        { name: 'energy.gov', url: 'https://www.energy.gov/node/1626786' },
        { name: 'EIA', url: 'https://www.eia.gov/totalenergy/data/monthly/' },
        {
          name: 'Postal Service',
          url: 'https://about.usps.com/who/profile/history/domestic-letter-rates-since-1863.htm',
        },
        { name: 'Labor Department, via FRED', url: 'https://fred.stlouisfed.org/data/STTMINWGFG' },
        {
          name: 'price index, via the Minneapolis Fed',
          url: 'https://www.minneapolisfed.org/community/financial-and-economic-education/cpi-calculator-information/consumer-price-index-and-inflation-rates-1913',
        },
      ],
    },
    {
      id: 'distance',
      label: 'Distance',
      firstYear,
      fromZero: true,
      measures: [
        miles('Around Earth’s axis', SPIN_KM_PER_SECOND),
        miles('Around the Sun', EARTH_KM_PER_SECOND),
        miles('Around the Milky Way', SUN_KM_PER_SECOND),
        miles('Past the Big Bang’s glow', GLOW_KM_PER_SECOND),
        miles('Through spacetime', LIGHT_KM_PER_SECOND),
        byBirthday('Younger than if standing still', (age) =>
          writeSpan(secondsYounger(GLOW_KM_PER_SECOND, age)),
        ),
      ],
      changes: [],
      note: `How far ${life.name} has gone by his birthday that year, sitting still. These do not add up to one total: each is the same trip, measured against something different. Earth’s spin is for a life spent around Chicago. The Big Bang’s glow fills all of space, so it is the nearest thing to a fixed background. Spacetime counts time as distance, one light-year for each year lived; that is a popular way to picture relativity, and some physicists dislike it. Moving clocks run slow, which is where the last row comes from; it leaves out gravity.`,
      sources: [
        {
          name: 'NASA, Earth',
          url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html',
        },
        {
          name: 'NASA, Milky Way',
          url: 'https://science.nasa.gov/solar-system/solar-system-facts',
        },
        { name: 'Planck, on the glow', url: 'https://arxiv.org/abs/1303.5087' },
        {
          name: 'Wikipedia, on spacetime',
          url: 'https://en.wikipedia.org/wiki/Four-velocity',
        },
      ],
    },
  ];
}
