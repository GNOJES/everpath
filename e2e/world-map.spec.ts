import { expect, test } from '@playwright/test';

test('fixed-branch crossroads, relic sanctuary, Act 2-3 biomes/bosses, checkpoint resume, and exploration map fit 320x568 mobile', async ({ browser }) => {
 const context = await browser.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
 const page = await context.newPage();
 const errors: string[] = [];
 page.on('pageerror', e => errors.push(e.message));

 try {
  await page.clock.install();
  await page.route('**/worldmap-e2e', route => route.fulfill({
   contentType: 'text/html',
   body: '<meta name="viewport" content="width=device-width"><div id="app"></div><script type="module">import "/src/style.css"; import {App} from "/src/ui/app.ts"; window.worldApp = new App(document.querySelector("#app"));</script>',
  }));

  await page.goto('/worldmap-e2e');
  await page.locator('[data-action="embark"]').tap();
  const selectOverflow = await page.locator('.menu-panel').evaluate(el => el.scrollHeight - el.clientHeight);
  expect(selectOverflow).toBeLessThanOrEqual(1);

  // Open Exploration Map from Hero Select and inspect 320x568 fit.
  await page.locator('[data-action="worldmap"]').tap();
  await expect(page.locator('.worldmap-panel')).toBeVisible();
  await expect(page.locator('.worldmap-node')).toHaveCount(6);
  const mapOverflow = await page.locator('.worldmap-panel').evaluate(el => el.scrollHeight - el.clientHeight);
  expect(mapOverflow).toBeLessThanOrEqual(1);
  await page.locator('[data-action="map-node"][data-node="swamp_2"]').tap();
  await expect(page.locator('.worldmap-detail')).toContainText('역병 군주 말라크');
  await page.screenshot({ path: 'test-results/worldmap-modal.png' });

  await page.locator('[data-action="worldmap-back"]').first().tap();
  await page.locator('[data-action="start"]').tap();
  await page.clock.runFor(200);

  // Trigger Act 1 boss defeat into Crossroads clearing.
  await page.evaluate(() => {
   const { sim } = (window as unknown as { worldApp: { sim: import('../src/game/simulation').GameSimulation } }).worldApp;
   sim.state.player.hp = 52;
   sim.state.elapsed = 602;
   const boss = sim.spawnEnemy('warden', 216, 170)!;
   sim.damageEnemy(boss, 1e9);
  });
  await page.clock.runFor(1600);
  await expect(page.locator('#campaign-goal')).toHaveText('갈림길 · 이동해 선택');
  await page.screenshot({ path: 'test-results/worldmap-crossroad.png' });

  // Dwell onto Left Gate (swamp_2) -> opens Act 2 Relic Sanctuary WITHOUT free heal beforehand.
  await page.evaluate(() => {
   const { sim } = (window as unknown as { worldApp: { sim: import('../src/game/simulation').GameSimulation } }).worldApp;
   sim.state.player.x = 112;
   sim.state.player.y = 188;
   for (let i = 0; i < 12; i++) sim.update(0.05);
  });
  await page.clock.runFor(100);
  await expect(page.locator('.relic-panel')).toBeVisible();
  await expect(page.locator('.relic-status-bar')).toContainText('체력 52/');
  await page.screenshot({ path: 'test-results/worldmap-relic.png' });

  // Pick first relic -> resumes combat in swamp_2 + saves checkpoint.
  await page.locator('[data-action="relic"]').first().tap();
  await page.clock.runFor(150);
  await expect(page.locator('#hud-level')).toContainText('2막');

  // Verify terrain switched to terrain-swamp and Act 2 boar / necromancer sheets render.
  const swampTextures = await page.evaluate(() => {
   const app = (window as unknown as { worldApp: { sim: import('../src/game/simulation').GameSimulation; scene: import('phaser').Scene & { ground: { texture: { key: string } } } } }).worldApp;
   app.sim.state.actElapsed = 149.98;
   app.sim.state.nextBoss = 150;
   app.sim.update(0.05);
   app.sim.state.actElapsed = 389.98;
   app.sim.update(0.05);
   for (const e of app.sim.state.enemies) e.entryTarget = undefined;
   return {
    ground: app.scene.ground.texture.key,
    bossStyles: app.sim.state.enemies.filter(e => e.bossStyle).map(e => e.bossStyle),
   };
  });
  await page.clock.runFor(200);
  expect(swampTextures.ground).toBe('terrain-swamp');
  expect(swampTextures.bossStyles).toContain('boar');
  expect(swampTextures.bossStyles).toContain('necromancer');
  await page.screenshot({ path: 'test-results/worldmap-act2-swamp.png' });

  // Reload page and confirm [2막 이어하기 · 안개 늪지] appears and resumes Act 2.
  await page.reload();
  const resumeBtn = page.locator('[data-action="resume-checkpoint"]');
  await expect(resumeBtn).toBeVisible();
  await expect(resumeBtn).toContainText('2막 이어하기 · 안개 늪지');
  await resumeBtn.tap();
  await page.clock.runFor(200);
  await expect(page.locator('#hud-level')).toContainText('2막');

  // Switch cleanly via Crossroads to Act 3 caldera_3 (dragon boss), defeat it, and verify Result + Map.
  await page.evaluate(() => {
   const { sim } = (window as unknown as { worldApp: { sim: import('../src/game/simulation').GameSimulation } }).worldApp;
   sim.state.actNode = 'canyon_2';
   sim.state.status = 'crossroad';
   sim.chooseCrossroad('caldera_3');
  });
  await page.clock.runFor(100);
  await page.locator('[data-action="relic"]').first().tap();
  await page.clock.runFor(150);

  const act3Ground = await page.evaluate(() => {
   const app = (window as unknown as { worldApp: { sim: import('../src/game/simulation').GameSimulation; scene: import('phaser').Scene & { ground: { texture: { key: string } } } } }).worldApp;
   app.sim.state.actElapsed = 419.98;
   app.sim.update(0.05);
   const boss = app.sim.state.enemies.find(e => e.kind === 'warden')!;
   boss.entryTarget = undefined;
   return { ground: app.scene.ground.texture.key, style: boss.bossStyle, title: boss.bossTitle };
  });
  await page.clock.runFor(150);
  expect(act3Ground).toEqual({ ground: 'terrain-caldera', style: 'dragon', title: '잿빛 용제 이그니스' });
  await page.screenshot({ path: 'test-results/worldmap-act3-dragon.png' });

  await page.evaluate(() => {
   const { sim } = (window as unknown as { worldApp: { sim: import('../src/game/simulation').GameSimulation } }).worldApp;
   const boss = sim.state.enemies.find(e => e.kind === 'warden')!;
   sim.damageEnemy(boss, 1e9);
  });
  await page.clock.runFor(1850);
  await expect(page.locator('.result-panel')).toBeVisible();
  await expect(page.locator('.result-panel')).toContainText('세계 분기 완주');
  await expect(page.locator('.result-route')).toContainText('안개 늪지 → 화염 제단');
  const resultOverflow = await page.locator('.result-panel').evaluate(el => el.scrollHeight - el.clientHeight);
  expect(resultOverflow).toBeLessThanOrEqual(1);
  await page.screenshot({ path: 'test-results/worldmap-result.png' });

  expect(errors).toEqual([]);
 } finally {
  await context.close();
 }
});
