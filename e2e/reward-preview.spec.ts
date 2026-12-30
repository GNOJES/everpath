import { expect, test } from '@playwright/test';
import type { GameSimulation } from '../src/game/simulation';
import type { SaveStore } from '../src/game/save';

declare global {
 interface Window { rewardQA: { sim: GameSimulation; store: SaveStore; handleWebBack(): boolean } }
}

test.use({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
test('preview offers are optional and settle exactly once on a small phone', async ({ page }) => {
 page.setDefaultTimeout(6500);
 const errors: string[] = [];
 page.on('pageerror', error => errors.push(error.message));
 await page.route('**/reward-check*', route => route.fulfill({
  contentType: 'text/html',
  body: '<meta name="viewport" content="width=device-width"><div id="app"></div><script type="module">import "/src/style.css"; import {App} from "/src/ui/app.ts"; window.rewardQA = new App(document.querySelector("#app"));</script>',
 }));
 const button = (action: string) => page.locator('[data-action="' + action + '"]').first();
 const saved = () => page.evaluate(() => window.rewardQA.store.data);
 await page.goto('/reward-check?rewardPreview');
 await button('embark').tap();
 await page.evaluate(() => { window.rewardQA.store.data.upgrades.reroll = 1; });
 await button('start').tap();
 await page.evaluate(() => {
  const sim = window.rewardQA.sim;
  sim.state.enemies = [];
  sim.gainXp(sim.state.xpNext);
 });
 await expect(button('preview-reroll')).toHaveCount(0);
 await button('reroll').tap();
 await button('preview-reroll').tap();
 await button('offer-cancel').tap();
 await button('preview-reroll').tap();
 await button('offer-accept').tap();
 await expect(button('preview-reroll')).toHaveCount(0);
 await button('upgrade').tap();
 await expect(button('preview-heal')).toBeHidden();
 await page.evaluate(() => {
  const sim = window.rewardQA.sim;
  sim.state.player.hp = 1;
  sim.damageEnemy(sim.spawnEnemy('boss', 100, 100)!, 1e6);
  Object.assign(sim, { pendingKillXp: [], spawnTimer: 999 });
 });
 await button('preview-heal').tap();
 await page.evaluate(() => window.rewardQA.handleWebBack());
 await button('preview-heal').tap();
 await button('offer-accept').tap();
 await expect(button('preview-heal')).toBeHidden();
 const p = await page.evaluate(() => window.rewardQA.sim.state.player);
 expect(p.hp).toBe(1 + Math.ceil(p.maxHp * .3));
 const die = () => page.evaluate(() => {
  const sim = window.rewardQA.sim;
  Object.assign(sim.state, { elapsed: 481, nextBoss: 600, gold: 101 });
  Object.assign(sim.state.player, { invincible: 0, shield: 0 });
  sim.damagePlayer(1e6);
 });
 await die();
 await expect(page.getByRole('dialog')).toBeVisible();
 expect((await saved()).totalRuns).toBe(0);
 await page.evaluate(() => window.rewardQA.handleWebBack());
 await expect(page.getByRole('dialog')).toBeVisible();
 await button('offer-accept').tap();
 const revived = await page.evaluate(() => window.rewardQA.sim.state.player);
 expect(revived.hp).toBe(Math.ceil(revived.maxHp / 2));
 expect(revived.invincible).toBeGreaterThan(0);
 await die();
 await button('preview-gold').tap();
 expect((await saved()).gold).toBe(101);
 await button('offer-accept').tap();
 await expect(button('preview-gold')).toHaveCount(0);
 expect(await saved()).toMatchObject({ totalRuns: 1, gold: 151, history: [{ gold: 151 }] });
 expect(await page.locator('.result-panel').evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
 await page.reload();
 await button('embark').tap();
 await button('start').tap();
 await die();
 await button('offer-cancel').tap();
 await expect(button('preview-gold')).toBeVisible();
 expect(await saved()).toMatchObject({ totalRuns: 2, gold: 252, history: [{ gold: 151 }, { gold: 101 }] });
 expect(errors).toEqual([]);
});
