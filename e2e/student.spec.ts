import { expect, type Page, test } from '@playwright/test';
import { EXHIBIT_IDS } from '../src/content/schema.ts';
import exhibits from '../src/data/exhibits.json' with { type: 'json' };
import sources from '../src/data/sources.json' with { type: 'json' };

const HALL = '#/great-exhibition/student/';
const canvas = (page: Page) => page.locator('canvas');
const settled = (page: Page) => expect(canvas(page)).toHaveAttribute('data-moving', 'false', { timeout: 30_000 });
const title = (page: Page) => page.getByRole('complementary').getByRole('heading', { level: 2 });
const slider = (page: Page) => page.getByRole('slider', { name: 'Pull the hall apart' });

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('starts at the timeline, and only the Great Exhibition opens', async ({ page }, info) => {
  await page.goto('./');
  await expect(page.getByRole('listitem')).toHaveCount(4);
  await expect(page.getByText('Coming later')).toHaveCount(3);
  const bars = await page.locator('.bar').evaluateAll((all) => all.map((b) => b.getBoundingClientRect().toJSON() as DOMRect));
  for (const [i, bar] of bars.entries()) {
    expect(bar.right).toBeLessThanOrEqual(page.viewportSize()!.width);
    if (i > 0) expect(bar.top).toBeGreaterThanOrEqual(bars[i - 1]!.bottom);
  }
  await page.screenshot({ path: `test-results/student/${info.project.name}-timeline.png` });
  await page.getByRole('button', { name: 'Enter the hall' }).click();
  await settled(page);
  expect(page.url()).toContain(`${HALL}overview`);
});

test('every exhibit opens from its own address, in any order', async ({ page }, info) => {
  for (const id of EXHIBIT_IDS.toReversed()) {
    await page.goto(`./${HALL}${id}/read`);
    await settled(page);
    await expect(title(page)).toBeVisible();
    await page.screenshot({ path: `test-results/student/${info.project.name}-${id}.png` });
    // The whole summary fits without scrolling.
    expect(await page.locator('.panel-scroll').evaluate((e) => e.scrollHeight <= e.clientHeight)).toBe(true);
    await page.getByRole('button', { name: 'Read more' }).click();
    await expect(page.locator('.evidence')).toHaveCount(5);
  }
});

test('the Back button returns to the last exhibit', async ({ page }) => {
  await page.goto(`./${HALL}pugin-armoire/read`);
  await expect(title(page)).toHaveText(/armoire/);
  await page.getByRole('button', { name: '3 Glass' }).first().click();
  await page.getByRole('button', { name: 'Read about this exhibit' }).click();
  await expect(title(page)).toHaveText(/Fountain/);
  await page.goBack();
  await expect(title(page)).toHaveText(/armoire/);
  await page.getByRole('button', { name: 'Timeline' }).click();
  await expect(page.getByRole('button', { name: 'Enter the hall' })).toBeVisible();
  await page.goBack();
  await expect(title(page)).toHaveText(/armoire/);
});

test('labels can be switched off, and never overlap', async ({ page }) => {
  await page.goto(`./${HALL}overview`);
  await settled(page);
  const boxes = await page
    .locator('.hotspot, .caption')
    .evaluateAll((all) =>
      all.filter((l) => getComputedStyle(l).visibility === 'visible').map((l) => l.getBoundingClientRect().toJSON() as DOMRect),
    );
  expect(boxes.length).toBeGreaterThan(3);
  boxes.forEach((a, i) =>
    boxes.slice(i + 1).forEach((b) => {
      expect(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top).toBe(true);
    }),
  );
  await page.getByRole('button', { name: 'Labels' }).click();
  await expect(page.locator('.hotspot')).toHaveCount(0);
});

test('the hall pulls apart, hides parts and comes back together', async ({ page }, info) => {
  await page.goto(`./${HALL}overview`);
  await settled(page);
  const inside = await canvas(page).getAttribute('data-camera');
  await page.getByRole('button', { name: 'See how it was built' }).click();
  await settled(page);
  await expect(page.locator('.part-labels p')).toHaveCount(4);
  await expect(page.locator('.part-labels')).toContainText('Cast iron');
  const whole = await canvas(page).getAttribute('data-camera');

  // The arrow keys move the slider one step at a time.
  await slider(page).focus();
  await page.keyboard.press('ArrowRight');
  await expect(slider(page)).toHaveValue('1');
  await page.keyboard.press('End');
  await expect(slider(page)).toHaveValue('100');
  await expect(canvas(page)).not.toHaveAttribute('data-camera', whole!);
  await page.screenshot({ path: `test-results/student/${info.project.name}-apart.png` });

  for (const part of ['Glass', 'Transept ribs', 'Girders', 'Columns']) {
    await page.getByRole('checkbox', { name: part }).uncheck();
    await expect(page.locator('.part-labels p', { hasText: part })).toHaveCount(0);
  }
  await page.getByRole('button', { name: 'Reset view' }).click();
  await settled(page);
  await expect(slider(page)).toHaveValue('0');
  await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(4);
  await expect(canvas(page)).toHaveAttribute('data-camera', whole!);

  await page.keyboard.press('Escape');
  await settled(page);
  await expect(canvas(page)).toHaveAttribute('data-camera', inside!);
});

test('full screen turns on and off', async ({ page }) => {
  await page.goto(`./${HALL}overview`);
  const button = page.getByRole('button', { name: 'Full screen' });
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'false');
});

test('the sources page lists every source and what is still to be checked', async ({ page }, info) => {
  await page.goto('./');
  await expect(page.getByRole('button', { name: 'Sources and credits' })).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: 'Sources and credits' }).click();
  await expect(page.getByRole('link')).toHaveCount(sources.length);
  await expect(page.getByText('William Morris, 1880')).toBeVisible();
  // A source that nothing uses should be removed from the list.
  expect(await page.locator('li:has(a):not(:has-text("Used in:"))').allInnerTexts()).toEqual([]);
  await page.screenshot({ path: `test-results/student/${info.project.name}-sources.png` });
  await page.getByRole('button', { name: 'Timeline' }).click();
  await expect(page.getByRole('button', { name: 'Enter the hall' })).toBeVisible();
});

test('the first visit to the hall loads less than 5 MB', async ({ page }) => {
  let bytes = 0;
  page.on('response', (r) => void r.body().then((b) => (bytes += b.length), () => undefined));
  await page.goto(`./${HALL}overview`);
  await settled(page);
  expect(bytes).toBeGreaterThan(500_000);
  expect(bytes).toBeLessThan(5_000_000);
});

test('each exhibit has labels for its details, inside the picture', async ({ page }, info) => {
  for (const { id, details } of exhibits) {
    await page.goto(`./${HALL}${id}/read`);
    await settled(page);
    const labels = page.locator('.part-labels p');
    await expect(labels).toHaveCount(details.length);
    const stage = (await canvas(page).boundingBox())!;
    const lines = await page.locator('.part-labels line').evaluateAll((all) => all.map((l) => Number(l.getAttribute('x2'))));
    for (const [i, label] of (await labels.all()).entries()) {
      const box = (await label.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(stage.width);
      // A label never covers the point it names.
      expect(lines[i]! < box.x || lines[i]! > box.x + box.width).toBe(true);
    }
    await page.screenshot({ path: `test-results/details/${info.project.name}-${id}.png` });
  }
  await page.getByRole('button', { name: 'Labels' }).click();
  await expect(page.locator('.part-labels p')).toHaveCount(0);
});

test('without 3D, the same text is shown as a list', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto(`./${HALL}overview`);
  await expect(page.locator('main li h2')).toHaveCount(6);
  await expect(page.getByText('84,000')).toBeVisible();
});

for (const [button, file] of [['6 Furniture', 'armoire'], ['5 Metalwork', 'casket'], ['4 Ceramics', 'centrepiece'], ['2 Textiles', 'cloth'], ['1 Machinery', 'hammer'], ['3 Glass', 'fountain']] as const)
  test(`the carved ${file} is fetched only when it is opened`, async ({ page }) => {
    const models: string[] = [];
    page.on('response', (r) => {
      if (r.url().endsWith('.glb') && !r.url().endsWith('-far.glb')) models.push(`${r.status()} ${r.url().split('/').pop()}`);
    });
    await page.goto(`./${HALL}overview`);
    await settled(page);
    expect(models).toEqual([]);
    await page.getByRole('button', { name: button }).first().click();
    await expect.poll(() => models).toEqual([`200 ${file}.glb`]);
  });

test('the armoire is still drawn if its carved model cannot be fetched', async ({ page }) => {
  await page.route('**/*.glb', (route) => route.abort());
  await page.goto(`./${HALL}pugin-armoire/read`);
  await settled(page);
  await expect(page.locator('.part-labels p')).toHaveCount(3);
});
