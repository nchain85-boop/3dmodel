import { expect, type Page, test } from '@playwright/test';
import { EXHIBIT_IDS } from '../src/content/schema.ts';
import { PerspectiveCamera, Vector3 } from 'three';
import { EXHIBIT_POSITIONS } from '../src/scene/layout.ts';
import { FIELD_OF_VIEW } from '../src/scene/stops.ts';

const HALL = '#/great-exhibition/teacher/';
const canvas = (page: Page) => page.locator('canvas');
const settled = (page: Page) => expect(canvas(page)).toHaveAttribute('data-moving', 'false', { timeout: 30_000 });
const title = (page: Page) => page.getByRole('complementary').getByRole('heading', { level: 2 });
const next = (page: Page) => page.getByRole('button', { name: 'Next', exact: true });
const back = (page: Page) => page.getByRole('button', { name: 'Back', exact: true });
const script = (page: Page) => page.locator('.script');

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('Next walks the whole route, with panel and script at each exhibit', async ({ page }, info) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Teach this hall' }).click();
  await settled(page);
  await expect(back(page)).toBeDisabled();
  await expect(page.locator('.hotspot')).toHaveCount(0);
  const scripts = new Set([await script(page).textContent()]);

  for (const [i, id] of EXHIBIT_IDS.entries()) {
    await next(page).click();
    await settled(page);
    await expect(page.getByText(`Stop ${i + 2} of 8`)).toBeVisible();
    await expect(title(page)).toBeVisible();
    expect(page.url()).toContain(`${HALL}${id}/read`);
    // The button keeps focus, so Enter works for the next step.
    await expect(next(page)).toBeFocused();
    expect(await page.locator('.panel-scroll').evaluate((e) => e.scrollHeight <= e.clientHeight), id).toBe(true);
    scripts.add(await script(page).textContent());
    await page.screenshot({ path: `test-results/teacher/${info.project.name}-${id}.png` });
  }
  await next(page).click();
  await expect(next(page)).toBeDisabled();
  scripts.add(await script(page).textContent());
  expect(scripts.size).toBe(8);
  await back(page).click();
  await expect(title(page)).toHaveText(/armoire/);
});

test('the keyboard and a presentation remote work', async ({ page }) => {
  await page.goto(`./${HALL}overview`);
  await settled(page);
  await page.keyboard.press('PageDown');
  await expect(title(page)).toHaveText('Steam hammer');
  await page.keyboard.press('ArrowRight');
  await expect(title(page)).toHaveText(/tablecloth/);
  await page.keyboard.press('PageUp');
  await expect(title(page)).toHaveText('Steam hammer');
  await page.keyboard.press('s');
  await expect(script(page)).toHaveCount(0);
  await page.keyboard.press('s');
  await expect(script(page)).toBeVisible();

  // The slider keeps its own arrow keys.
  await page.keyboard.press('ArrowLeft');
  await page.getByRole('button', { name: 'See how it was built' }).click();
  await page.getByRole('slider').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('slider')).toHaveValue('1');
  await expect(page.getByText('Stop 1 of 8')).toBeVisible();
});

test('changing mode keeps the exhibit open', async ({ page }) => {
  await page.goto('./#/great-exhibition/student/gueyton-casket/more');
  await settled(page);
  await expect(script(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Teacher mode' }).click();
  await expect(script(page)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Social impact' })).toBeVisible();
  await page.getByRole('button', { name: 'Student mode' }).click();
  await expect(script(page)).toHaveCount(0);
  await expect(title(page)).toHaveText('Jewelled silver casket');
});

test('text is large and nothing covers the tablecloth', async ({ page }, info) => {
  await page.goto(`./${HALL}walmsley-tablecloth/read`);
  await settled(page);
  const size = (selector: string) => page.locator(selector).first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  if (info.project.name === 'projector') {
    expect(await size('.script')).toBeCloseTo(28, 0);
    expect(await size('.panel h2')).toBeCloseTo(48, 0);
  }
  expect(await size('nav button')).toBeGreaterThanOrEqual(18);

  const box = (await canvas(page).boundingBox())!;
  const at = (await canvas(page).getAttribute('data-camera'))!.split(',').map(Number) as [number, number, number];
  const [ex, , ez] = EXHIBIT_POSITIONS['walmsley-tablecloth'];
  const camera = new PerspectiveCamera(FIELD_OF_VIEW, box.width / box.height, 0.1, 500);
  camera.position.set(...at);
  camera.lookAt(ex, 2.2, ez);
  camera.updateMatrixWorld();
  const points = [0, 3.3].flatMap((h) => [-1.55, 1.55].map((dz) => new Vector3(ex + 0.45, h, ez + dz).project(camera)));
  const xs = points.map((p) => box.x + ((p.x + 1) / 2) * box.width);
  const ys = points.map((p) => box.y + ((1 - p.y) / 2) * box.height);
  const cloth = { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
  for (const cover of ['header', '.help', '.panel', '.teacher-bar', 'nav']) {
    const b = (await page.locator(cover).boundingBox())!;
    const apart = b.x + b.width <= cloth.left || b.x >= cloth.right || b.y + b.height <= cloth.top || b.y >= cloth.bottom;
    expect(apart, `${cover} covers the cloth`).toBe(true);
  }
});

test('the Chinese trial shows one exhibit with every character available', async ({ page }, info) => {
  await page.goto(`./?lang=zh${HALL}walmsley-tablecloth/more`);
  await settled(page);
  await expect(title(page)).toHaveText('水晶宫图案提花桌布');
  await expect(script(page)).toContainText('先看桌布的中央');
  await page.getByRole('button', { name: '标签' }).click();
  await page.getByRole('button', { name: '关闭' }).click();
  await expect(page.locator('.hotspot', { hasText: '2 纺织' })).toBeVisible();
  await page.goto(`./?lang=zh${HALL}walmsley-tablecloth/more`);
  await settled(page);
  const missing = await page.evaluate(async () => {
    const characters = [...new Set(document.body.innerText.match(/[\u3000-\u9fff\uff00-\uffef]/g))];
    const found = await Promise.all(characters.map((c) => document.fonts.load('16px "Noto Serif SC"', c)));
    return { checked: characters.length, missing: characters.filter((_, i) => found[i]!.length === 0) };
  });
  expect(missing.checked).toBeGreaterThan(150);
  expect(missing.missing).toEqual([]);
  await page.screenshot({ path: `test-results/teacher/${info.project.name}-chinese.png` });
});
