import { expect, type Page, test } from '@playwright/test';
import reactions from '../src/data/reactions.json' with { type: 'json' };

const canvas = (page: Page) => page.locator('canvas');
const settled = (page: Page) => expect(canvas(page)).toHaveAttribute('data-moving', 'false', { timeout: 30_000 });
const SECTIONS = { 'voices-of-1851': 'Voices of 1851', 'later-responses': 'Later responses' };

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('every entry shows its type, person, date, source and status, in its own section', async ({ page }, info) => {
  await page.goto('./#/great-exhibition/student/reactions');
  await settled(page);
  await page.getByRole('button', { name: 'Read the reactions' }).click();
  let seen = 0;
  for (const [section, name] of Object.entries(SECTIONS)) {
    await page.getByRole('button', { name }).click();
    const expected = reactions.filter((r) => r.section === section);
    const shown: string[] = [];
    for (const [i, theme] of (await page.locator('.themes button').all()).entries()) {
      await theme.click();
      for (const entry of await page.locator('.reaction').all()) {
        const text = (await entry.innerText()).replaceAll('\n', ' ');
        shown.push(text);
        expect(text).toMatch(/Direct quote|Modern teaching summary/);
        expect(text).toMatch(/Verified|To be checked: \w+/);
        await expect(entry.getByRole('link')).toHaveAttribute('href', /^https:/);
      }
      await page.screenshot({ path: `test-results/reactions/${info.project.name}-${section}-${i}.png` });
    }
    expect(shown).toHaveLength(expected.length);
    for (const r of expected)
      expect(shown.some((t) => t.includes(r.text ?? r.person!) && t.includes(`${r.person}, ${r.date}`)), r.id).toBe(true);
    seen += shown.length;
  }
  expect(seen).toBe(reactions.length);
});

test('opens by itself at the end of the teaching route', async ({ page }, info) => {
  await page.goto('./#/great-exhibition/teacher/pugin-armoire/read');
  await settled(page);
  await page.keyboard.press('PageDown');
  await settled(page);
  await expect(page.getByRole('heading', { name: 'What people wrote' })).toBeVisible();
  await expect(page.locator('.script')).toContainText('Later responses');
  await page.screenshot({ path: `test-results/reactions/${info.project.name}-teacher.png` });
});
