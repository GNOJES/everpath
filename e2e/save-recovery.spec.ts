import { expect, test } from '@playwright/test';

const key = 'everpath.save.v1';
const backup = key + '.recovery';
const legacy = JSON.stringify({ version: 1, progressionEconomy: 2, gold: 286, invested: 87,
 upgrades: { attack: 2, speed: 1 }, history: [{ runId: 'mobile', hero: 'mage', time: 618, kills: 1312 }] });
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test('recovers a mobile purchase and history across a corrupted launch', async ({ page }) => {
 await page.addInitScript(({ key, legacy }) => {
  if (!sessionStorage.seeded) {
   localStorage.setItem(key, legacy);
   sessionStorage.seeded = 'yes';
  } else if (sessionStorage.corrupt) {
   localStorage.setItem(key,'{');
   delete sessionStorage.corrupt;
  }
 }, { key, legacy });
 await page.goto('/');
 const gold = page.locator('[data-action="shop"] .mini-coin');
 await expect(gold).toHaveText('286');
 expect(await page.evaluate(k => localStorage.getItem(k), backup)).toBe(legacy);
 await page.locator('[data-action="shop"]').tap();
 await page.locator('[data-action="buy"][data-id="hp"]').tap();
 const expected = await page.evaluate(k => localStorage.getItem(k), key);
 expect(JSON.parse(expected!)).toMatchObject({ gold: 266, upgrades: { hp: 1, attack: 2 }, history: [{ kills: 1312 }] });
 await page.evaluate(() => { sessionStorage.corrupt = 'yes'; });
 await page.reload();
 await expect(page.getByRole('status').filter({hasText:'복구했습니다'})).toBeVisible();
 await expect(gold).toHaveText('266');
 expect(await page.evaluate(keys => keys.map(k=>localStorage.getItem(k)), [key, backup])).toEqual([expected,expected]);
 await page.reload();
 await expect(gold).toHaveText('266');
 await expect(page.locator('.save-recovered')).toHaveCount(0);
});

test('protects both corrupt copies through pagehide and rechecks them on retry', async ({ page }) => {
 await page.addInitScript(([key,backup]) => {
  localStorage.setItem(key,'{');
  localStorage.setItem(backup,'null');
 }, [key,backup]);
 await page.goto('/');
 await expect(page.getByRole('alert')).toContainText('기존 기록을 보호');
 await expect(page.locator('[data-action=embark]')).toHaveCount(0);
 await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
 expect(await page.evaluate(keys => keys.map(k=>localStorage.getItem(k)), [key,backup])).toEqual(['{','null']);
 await page.evaluate(({backup,legacy})=>localStorage.setItem(backup,legacy), {backup,legacy});
 await page.getByRole('button',{name:'다시 시도'}).tap();
 await expect(page.locator('[data-action="shop"] .mini-coin')).toHaveText('286');
 expect(await page.evaluate(k=>localStorage.getItem(k),key)).toBe(legacy);
});
