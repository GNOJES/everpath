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
 const fresh = async () => {
  await page.reload();
  await button('embark').tap();
  await button('start').tap();
 };
 const die = (elapsed = 481) => page.evaluate(elapsed => {
  const sim = window.rewardQA.sim;
  Object.assign(sim.state, { elapsed, nextBoss: 600, gold: 101 });
  Object.assign(sim.state.player, { invincible: 0, shield: 0 });
  sim.damagePlayer(1e6);
 }, elapsed);
 const defeatWolf = () => page.evaluate(() => {
  const sim = window.rewardQA.sim;
  sim.state.enemies = [];
  sim.state.player.hp = 1;
  sim.damageEnemy(sim.spawnEnemy('boss', 100, 100)!, 1e6);
  Object.assign(sim, { pendingKillXp: [], spawnTimer: 999 });
 });
 const noMoreOffers = async () => {
  await expect(page.locator('.result-panel')).toBeVisible();
  await expect(button('preview-gold')).toHaveCount(0);
 };
 await defeatWolf();
 await expect(button('preview-heal')).toBeHidden();
 await die();
 await noMoreOffers();

 await fresh();
 await defeatWolf();
 await button('preview-heal').tap();
 await page.evaluate(() => window.rewardQA.handleWebBack());
 await button('preview-heal').tap();
 await expect(page.getByRole('dialog')).toContainText('부활');
 await button('offer-accept').tap();
 await expect(button('preview-heal')).toBeHidden();
 const p = await page.evaluate(() => window.rewardQA.sim.state.player);
 expect(p.hp).toBe(1 + Math.ceil(p.maxHp * .3));
 await die(300);
 await noMoreOffers();

 await fresh();
 await die(480);
 await expect(page.getByRole('dialog')).toBeVisible();
 expect((await saved()).totalRuns).toBe(2);
 await page.evaluate(() => window.rewardQA.handleWebBack());
 await expect(page.getByRole('dialog')).toBeVisible();
 await button('offer-accept').tap();
 const revived = await page.evaluate(() => window.rewardQA.sim.state.player);
 expect(revived.hp).toBe(Math.ceil(revived.maxHp / 2));
 expect(revived.invincible).toBeGreaterThan(0);
 await die();
 await noMoreOffers();

 await fresh();
 await die(479);
 await button('preview-gold').tap();
 expect((await saved()).gold).toBe(404);
 await button('offer-accept').tap();
 await noMoreOffers();
 expect(await saved()).toMatchObject({ totalRuns: 4, gold: 454 });
 expect((await saved()).history.at(-1)?.gold).toBe(151);
 expect(await page.locator('.result-panel').evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
 await fresh();
 await die();
 await button('offer-cancel').tap();
 await noMoreOffers();
 expect(await saved()).toMatchObject({ totalRuns: 5, gold: 555 });
 // A revive after saving an act must still count after reloading that checkpoint.
 await fresh();
 await page.evaluate(() => {
  const { sim } = window.rewardQA;
  Object.assign(sim.state, { act:2, actNode:'swamp_2', route:['forest_1','swamp_2'] });
  sim.onCheckpoint?.(sim.createCheckpoint());
 });
 await die(601);
 await button('offer-accept').tap();
 expect((await saved()).checkpoint?.previewRewards?.revive).toBe(true);
 await page.reload();
 await button('resume-checkpoint').tap();
 await die(601);
 await noMoreOffers();
 expect((await saved()).totalRuns).toBe(6);
 expect(errors).toEqual([]);
});
