import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const rows = (page: Page) => page.locator('.row:visible');
async function openFacts(page: Page): Promise<void> {
  const toggle = page.getByRole('button', { name: /^Meanwhile in/ });
  if ((await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click();
}
const earth = (page: Page) => page.locator('.earth').getAttribute('transform');

for (const colorScheme of ['light', 'dark'] as const) {
  test(`has no axe violations in ${colorScheme}, with everything open`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('/');
    await page.getByLabel('Voyager 1’s distance').check();
    await page.getByLabel('Let the Sun move').check();
    await page.getByText('How true is this?').click();
    await openFacts(page);
    await page.getByText('About these numbers').click();
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
      .analyze();
    expect(violations).toEqual([]);
  });
}

test('the facts panel follows the year, compares it, and changes topic', async ({ page }) => {
  await page.goto('/');
  await openFacts(page);
  const panel = page.locator('.facts');
  await expect(panel.getByRole('row', { name: /^Hospitals/ })).toContainText('7,137');
  await expect(panel.getByRole('columnheader')).toHaveText(['1968', 'Latest']);
  await page.evaluate(() => {
    scrollTo(0, document.documentElement.scrollHeight);
  });
  await expect(page.locator('#facts-year')).toHaveText('2026');
  await expect(panel).toContainText('Last big change, 2010: Affordable Care Act signed');
  await panel.getByLabel('Police and prisons').check();
  await expect(panel.getByRole('row', { name: /^SWAT/ })).toContainText('from 2005');
  await panel.getByLabel('Prices').check();
  await expect(panel.getByRole('row', { name: /^Gallon of gas/ })).toContainText('34¢');
  await expect(panel.getByRole('row', { name: /^Gallon of gas/ })).toContainText('$3.26');
  await panel.getByLabel('Distance').check();
  await expect(panel.getByRole('row', { name: /^Around the Sun/ })).toContainText('34 billion');
});

test('the facts panel closes and opens from the keyboard', async ({ page }) => {
  await page.goto('/');
  const toggle = page.getByRole('button', { name: /^Meanwhile in/ });
  const before = await toggle.getAttribute('aria-expanded');
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(toggle).not.toHaveAttribute('aria-expanded', before ?? '');
});

test('the age bar never covers the facts button', async ({ page }) => {
  // At 664px tall, an iPhone 14 in Safari, the two bars land on the same spot before scrolling.
  for (const height of [600, 640, 664, 700, 760]) {
    await page.setViewportSize({ width: 390, height });
    await page.goto('/');
    const tapped = await page.locator('#facts-toggle').evaluate((el) => {
      const { left, top, width, height } = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(left + width / 2, top + height / 2));
    });
    expect(tapped, `${String(height)}px tall`).toBe(true);
  }
});

test('keyboard focus is never hidden behind the facts panel', async ({ page }) => {
  await page.goto('/');
  const target = page.locator('.source a').nth(12);
  await target.focus();
  const clear = () =>
    target.evaluate((el) => {
      const { left, bottom } = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(left + 4, bottom - 6));
    });
  // WebKit scrolls to a focused link a moment later, and the row may still be sliding in.
  await expect.poll(clear).toBe(true);
});

test('source links are real links with distinct names', async ({ page }) => {
  await page.goto('/');
  await expect(
    page.getByRole('link', { name: 'Source: Wikipedia on Hurricane Katrina' }),
  ).toHaveAttribute('href', 'https://en.wikipedia.org/wiki/Hurricane_Katrina');
  const names = await page.locator('.source a').allTextContents();
  expect(new Set(names).size).toBe(names.length);
});

test('the heading and the browser tab carry the same name', async ({ page }) => {
  await page.goto('/');
  const name = 'jv’s 58 trips around the sun';
  await expect(page).toHaveTitle(name);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
});

test('filters by thread from the keyboard and says how many are left', async ({ page }) => {
  await page.goto('/');
  const all = await rows(page).count();
  await page.getByRole('radio', { name: /^All/ }).focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('radio', { name: /^Space/ })).toBeChecked();
  const left = await rows(page).count();
  expect(left).toBeLessThan(all);
  await expect(page.getByRole('status')).toHaveText(
    `Showing ${String(left)} of ${String(all)} moments: Space.`,
  );
  for (const row of await rows(page).all()) await expect(row).toContainText('Space');
});

test('shows a two-thread row under both threads', async ({ page }) => {
  await page.goto('/');
  for (const thread of [/^Chicago/, /^Culture/]) {
    await page.getByRole('radio', { name: thread }).check();
    await expect(page.locator('.what', { hasText: 'Oprah goes national' })).toBeVisible();
  }
});

test('Earth follows the scroll from the first row to the last', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.row').first()).toHaveClass(/here/);
  await page.evaluate(() => {
    scrollTo(0, document.documentElement.scrollHeight);
  });
  await expect(page.locator('.row').last()).toHaveClass(/here/);
  await expect(page.locator('.center')).toContainText('58');
  await expect.poll(() => earth(page)).toBe('translate(200.00 10.00)');
});

test('the bold trail covers only the years lived so far', async ({ page }) => {
  await page.goto('/');
  // Read what is painted, not the attribute: a stylesheet rule once overrode the attribute.
  const bold = () =>
    page
      .locator('.trail')
      .evaluate((el) => Number.parseFloat(getComputedStyle(el).strokeDasharray));
  await expect.poll(bold).toBe(0);
  await page.evaluate(() => {
    scrollTo(0, document.documentElement.scrollHeight / 2);
  });
  await expect.poll(bold).toBeGreaterThan(0.1);
  await page.waitForTimeout(800);
  expect(await bold()).toBeLessThan(0.9);
});

test('letting the Sun move draws the corkscrew, and switching back restores the spiral', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const line = page.locator('.orbit');
  const flat = await line.getAttribute('d');
  const stars = () =>
    page.locator('.mark-star').evaluateAll((all) => all.map((el) => el.getAttribute('transform')));
  const flatStars = await stars();
  await page.getByLabel('Let the Sun move').check();
  // Motion is off, so it is finished straight away.
  expect(await line.getAttribute('d')).not.toBe(flat);
  await expect(page.locator('.sun')).toBeVisible();
  await expect(page.locator('#sun-note')).toContainText('squashed about 400 times');
  await expect(page.locator('.row').last()).toContainText('about 260 billion miles');
  await page.getByLabel('Let the Sun move').uncheck();
  expect(await line.getAttribute('d')).toBe(flat);
  expect(
    (await stars()).map((star) => star?.match(/[\d.]+/g)?.map((n) => Number(n).toFixed(1))),
  ).toEqual(flatStars.map((star) => star?.match(/[\d.]+/g)?.map((n) => Number(n).toFixed(1))));
  await expect(page.locator('.sun')).toBeHidden();
});

test('letting the Sun move keeps your place in the list', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 820 });
  await page.goto('/');
  const row = page.locator('.row', { hasText: 'Nasdaq peaks' });
  await row.evaluate((el) => {
    el.scrollIntoView({ block: 'center' });
  });
  // The first row starts out marked, so wait for the page to catch up with the scroll.
  await expect(page.locator('.row').first()).not.toHaveClass(/here/);
  const reading = await page.locator('.row.here .what').textContent();
  await page.getByLabel('Let the Sun move').check();
  await page.waitForTimeout(300);
  await expect(page.locator('.row.here .what')).toHaveText(reading ?? '');
});

test('switching Motion off finishes the corkscrew at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await page.getByLabel('Let the Sun move').check();
  await page.getByLabel('Motion', { exact: true }).uncheck();
  await expect(page.locator('.sun')).toBeVisible({ timeout: 300 });
});

test('reduced motion means nothing moves on its own', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByLabel('Motion', { exact: true })).not.toBeChecked();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  const last = page.locator('.row').last();
  expect(await last.locator('.body').evaluate((el) => getComputedStyle(el).transform)).toBe('none');
});

test('the Motion switch stops motion and is remembered', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await expect(page.getByLabel('Motion', { exact: true })).toBeChecked();
  expect(await page.evaluate(() => document.getAnimations().length)).toBeGreaterThan(0);
  await page.getByLabel('Motion', { exact: true }).uncheck();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await page.reload();
  await expect(page.getByLabel('Motion', { exact: true })).not.toBeChecked();
});

test('text waiting to slide in is still fully visible', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const waiting = page.locator('.row:not(.in)').last();
  expect(await waiting.locator('.body').evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
});

test('fits a 320px screen, even with a very long word', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await page.getByLabel('Voyager 1’s distance').check();
  await openFacts(page);
  await page
    .locator('.what')
    .first()
    .evaluate((el) => {
      el.textContent = 'x'.repeat(200);
    });
  const spill = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(spill).toBe(0);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the whole timeline is still there', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.what', { hasText: 'Jerry arrives in Waukegan' })).toBeVisible();
    await expect(
      page.locator('.what', { hasText: 'Voyager 1 reaches one light-day' }),
    ).toBeVisible();
    await expect(page.getByRole('radio')).toHaveCount(0);
  });
});
