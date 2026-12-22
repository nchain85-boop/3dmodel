import { expect, type Locator, type Page, test } from '@playwright/test';
import { PerspectiveCamera, Vector3 } from 'three';
import { EXHIBIT_POSITIONS } from '../src/scene/layout.ts';
import { FIELD_OF_VIEW } from '../src/scene/stops.ts';

const canvas = (page: Page) => page.locator('canvas');
const panel = (page: Page) => page.getByRole('complementary');
const settled = (page: Page) => expect(canvas(page)).toHaveAttribute('data-moving', 'false', { timeout: 30_000 });

/** Where the tablecloth and its stand appear on the screen, worked out from the live camera. */
async function clothOnScreen(page: Page) {
  const box = (await canvas(page).boundingBox())!;
  const [x, y, z] = (await canvas(page).getAttribute('data-camera'))!.split(',').map(Number) as [number, number, number];
  const [ex, , ez] = EXHIBIT_POSITIONS['walmsley-tablecloth'];
  const camera = new PerspectiveCamera(FIELD_OF_VIEW, box.width / box.height, 0.1, 500);
  camera.position.set(x, y, z);
  camera.lookAt(ex, 2.2, ez);
  camera.updateMatrixWorld();
  const points = [-0.45, 0.45].flatMap((dx) =>
    [0, 3.3].flatMap((h) => [-1.55, 1.55].map((dz) => new Vector3(ex + dx, h, ez + dz).project(camera))),
  );
  const xs = points.map((p) => box.x + ((p.x + 1) / 2) * box.width);
  const ys = points.map((p) => box.y + ((1 - p.y) / 2) * box.height);
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

async function expectClear(page: Page, covers: Locator[]) {
  const cloth = await clothOnScreen(page);
  for (const cover of covers) {
    const b = (await cover.boundingBox())!;
    const apart = b.x + b.width <= cloth.left || b.x >= cloth.right || b.y + b.height <= cloth.top || b.y >= cloth.bottom;
    expect(apart, `${cover} ${JSON.stringify(b)} covers ${JSON.stringify(cloth)}`).toBe(true);
  }
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#/great-exhibition/student/overview');
  await settled(page);
});

test('nothing covers the tablecloth before or after it is opened', async ({ page }, info) => {
  await page.getByRole('navigation').getByRole('button', { name: '2 Textiles' }).click();
  await settled(page);
  await expectClear(page, [page.locator('header'), page.locator('.help'), page.locator('.caption'), page.locator('nav'), page.locator('.hotspot[data-exhibit=walmsley-tablecloth]')]);
  await page.screenshot({ path: `test-results/panel/${info.project.name}-closed.png` });

  await page.getByRole('button', { name: 'Read about this exhibit' }).click();
  await expect.poll(async () => (await canvas(page).boundingBox())!.width).toBeLessThan(page.viewportSize()!.width * 0.63);
  await expectClear(page, [page.locator('header'), page.locator('.help'), panel(page), page.locator('nav')]);
  // The whole summary fits without scrolling.
  expect(await page.locator('.panel-scroll').evaluate((e) => e.scrollHeight <= e.clientHeight)).toBe(true);
  await page.screenshot({ path: `test-results/panel/${info.project.name}-summary.png` });

  await page.getByRole('button', { name: 'Read more' }).click();
  await expectClear(page, [panel(page)]);
  await page.screenshot({ path: `test-results/panel/${info.project.name}-expanded.png` });
});

test('every statement in the expanded view shows a status and a source link', async ({ page }) => {
  await page.getByRole('navigation').getByRole('button', { name: '2 Textiles' }).click();
  await page.getByRole('button', { name: 'Read about this exhibit' }).click();
  await page.getByRole('button', { name: 'Read more' }).click();
  await expect(page.locator('.evidence')).toHaveCount(5);
  for (const line of await page.locator('.evidence').all()) {
    await expect(line).toContainText(/Verified|To be checked/);
    await expect(line.getByRole('link').first()).toHaveAttribute('href', /^https:/);
  }
});

test('the label in the hall opens the exhibit from another stop', async ({ page }) => {
  await page.getByRole('navigation').getByRole('button', { name: '3 Glass' }).click();
  await settled(page);
  await page.locator('.hotspot[data-exhibit=walmsley-tablecloth]').click();
  await expect(panel(page).getByRole('heading', { level: 2 })).toHaveText(/tablecloth/i);
  await settled(page);
  await expect(page.locator('.hotspot[data-exhibit=walmsley-tablecloth]')).toHaveCount(0);
});

test('opens and closes from the keyboard', async ({ page }) => {
  await page.getByRole('navigation').getByRole('button', { name: '2 Textiles' }).focus();
  await page.keyboard.press('Enter');
  const read = page.getByRole('button', { name: 'Read about this exhibit' });
  await read.focus();
  await page.keyboard.press('Enter');
  await expect(panel(page).getByRole('heading', { level: 2 })).toBeFocused();
  await page.getByRole('button', { name: 'Read more' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Social impact' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Read more' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveCount(0);
  await expect(read).toBeFocused();
});
