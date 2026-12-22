import { expect, type Page, test } from '@playwright/test';
import { STOP_IDS } from '../src/content/schema.ts';
import { cameraAt, STOPS } from '../src/scene/stops.ts';

const canvas = (page: Page) => page.locator('canvas');
/** The toolbar buttons for the eight stops. The Timeline button comes before them. */
const stopButton = (page: Page, index: number) => page.getByRole('navigation').getByRole('button').nth(index + 1);
const HALL = './#/great-exhibition/student/overview';

/** Waits for the camera to stop at the starting view of a stop. */
async function arrivesAt(page: Page, index: number) {
  await expect(canvas(page)).toHaveAttribute('data-moving', 'false', { timeout: 60_000 });
  const expected = cameraAt(STOPS[STOP_IDS[index]!]);
  await expect
    .poll(async () => {
      const at = ((await canvas(page).getAttribute('data-camera')) ?? '').split(',').map(Number);
      return Math.hypot(...expected.map((n, i) => n - (at[i] ?? 999)));
    })
    .toBeLessThan(0.1);
}

test.beforeEach(async ({ page }) => {
  // Moves are instant here. One test below turns the animation back on.
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('visits all eight stops without errors or outside requests', async ({ page, baseURL }, info) => {
  const problems: string[] = [];
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('request', (r) => {
    if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== new URL(baseURL!).origin) problems.push(`outside request: ${r.url()}`);
  });
  await page.goto(HALL);
  await arrivesAt(page, 0);
  await expect(page.getByRole('navigation').getByRole('button')).toHaveCount(12);
  for (const [i, id] of STOP_IDS.entries()) {
    await stopButton(page, i).click();
    await arrivesAt(page, i);
    await expect(stopButton(page, i)).toHaveAttribute('aria-current', 'location');
    await page.screenshot({ path: `test-results/shots/${info.project.name}-${i}-${id}.png` });
  }
  expect(problems).toEqual([]);
});

test('reset returns to the starting view after orbit and zoom', async ({ page }) => {
  await page.goto(HALL);
  await stopButton(page, 2).click();
  await arrivesAt(page, 2);
  const before = await canvas(page).getAttribute('data-camera');
  await page.mouse.move(700, 300);
  await page.mouse.down();
  await page.mouse.move(900, 340, { steps: 4 });
  await page.mouse.up();
  await page.mouse.wheel(0, -400);
  await expect(canvas(page)).not.toHaveAttribute('data-camera', before!);
  await page.getByRole('button', { name: 'Reset view' }).click();
  await arrivesAt(page, 2);
});

test('animated moves end at the newest stop when several are chosen quickly', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(HALL);
  await arrivesAt(page, 0);
  for (const i of [1, 4, 2, 6, 3]) await stopButton(page, i).click();
  await arrivesAt(page, 3);
});

test('works from the keyboard', async ({ page }) => {
  await page.goto(HALL);
  await arrivesAt(page, 0);
  await stopButton(page, 6).focus();
  await page.keyboard.press('Enter');
  await arrivesAt(page, 6);
});

test('nothing in the interface overlaps or leaves the screen', async ({ page }) => {
  await page.goto(HALL);
  await arrivesAt(page, 0);
  const { width, height } = page.viewportSize()!;
  const boxes = await Promise.all(['header', '.help', '.caption', 'nav'].map((s) => page.locator(s).boundingBox()));
  for (const b of boxes) {
    expect(b!.x).toBeGreaterThanOrEqual(0);
    expect(b!.x + b!.width).toBeLessThanOrEqual(width);
    expect(b!.y + b!.height).toBeLessThanOrEqual(height);
  }
  boxes.forEach((a, i) =>
    boxes.slice(i + 1).forEach((b) => {
      const apart = a!.x + a!.width <= b!.x || b!.x + b!.width <= a!.x || a!.y + a!.height <= b!.y || b!.y + b!.height <= a!.y;
      expect(apart).toBe(true);
    }),
  );
  const last = (await page.getByRole('navigation').getByRole('button').last().boundingBox())!;
  expect(last.x + last.width).toBeLessThanOrEqual(width);
});

test('lists the exhibits when 3D is not available', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto(HALL);
  await expect(page.getByRole('listitem')).toHaveCount(6);
  await expect(page.getByRole('heading', { name: 'Crystal Fountain' })).toBeVisible();
});
