import {test,expect}from '@playwright/test';
test('a naturally ended run shows accurate totals and rates, then persists in small-phone history',async({browser})=>{
 const context=await browser.newContext({viewport:{width:320,height:568},isMobile:true,hasTouch:true});const page=await context.newPage();const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.clock.install();await page.goto('/');
 await page.locator('[data-action="embark"]').click();await page.locator('[data-action="start"]').click();
 for(let i=0;i<100;i++){if(await page.locator('.result-panel').isVisible())break;if(await page.locator('.upgrade-card').count())await page.locator('.upgrade-card').first().click();await page.clock.runFor(5000);}
 await expect(page.locator('.result-panel')).toBeVisible();await expect(page.getByRole('heading',{name:'원정 종료'})).toBeVisible();
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('everpath.save.v1')!));expect(saved.history).toHaveLength(1);const r=saved.history[0],c=r.combat;expect(c.spawned).toBe(c.killed+c.missed);expect(c.missed).toBe(c.escaped+c.withdrawn+c.remaining);expect(c.missRate).toBeCloseTo(100*c.missed/c.spawned);expect(c.missed).toBeGreaterThan(0);
 await expect(page.locator('[data-record-killed]')).toContainText(`${c.killed}마리`);await expect(page.locator('[data-record-missed]')).toContainText(`${c.missed}마리 · ${c.missRate.toFixed(1)}%`);
 const overflow = await page.locator('.result-panel').evaluate(panel => panel.scrollHeight - panel.clientHeight);
 expect(overflow).toBeLessThanOrEqual(1);
 await page.getByRole('button', { name: '숲 다시 도전' }).click();
 await expect(page.locator('.screen-select')).toBeVisible();
 await expect(page.locator('[data-hero="mage"]')).toBeVisible();
 await expect(page.locator('#hud')).toBeHidden();
 await page.locator('[data-hero="mage"]').click();
 await page.locator('[data-action="start"]').click();
 await expect(page.locator('.hud-hero')).toContainText('엘라');
 await page.reload();
 await page.getByRole('button', { name: '설정', exact: true }).click();
 await page.locator('[data-action="history"]').click();await page.locator('details summary').click();await expect(page.locator('[data-record-spawned]')).toContainText(`${c.spawned}마리`);await page.screenshot({path:'test-results/run-history-small.png'});
 await page.reload();await page.getByRole('button',{name:'설정',exact:true}).click();await page.getByRole('button',{name:'최근 원정 기록',exact:true}).click();await expect(page.locator('details')).toHaveCount(1);await expect(page.locator('details summary')).toContainText(`처치 ${c.killed}`);expect(errors).toEqual([]);await context.close();
});

test('bosses descend into the field with their own bars before the final result', async ({ page }) => {
 await page.clock.install();
 // Use the real App entry points with seeded encounter times in the test page.
 await page.route('**/boss-effect-test', route => route.fulfill({
  contentType: 'text/html',
  body: '<meta name="viewport" content="width=device-width"><div id="app"></div><script type="module">import "/src/style.css"; import {App} from "/src/ui/app.ts"; window.bossTest = new App(document.querySelector("#app"));</script>',
 }));
 await page.setViewportSize({ width: 390, height: 844 });
 await page.goto('/boss-effect-test');
 await page.getByRole('button', { name: '모험 시작' }).click();
 await page.getByRole('button', { name: '숲으로 떠나기' }).click();
 await page.clock.pauseAt(await page.evaluate(() => Date.now() + 250));
 const advanceTo = (elapsed: number) => page.evaluate(elapsed => {
  const { sim } = (window as unknown as { bossTest: { sim: import('../src/game/simulation').GameSimulation } }).bossTest;
  sim.state.elapsed = elapsed;
  if (elapsed < 600) sim.state.nextBoss = Math.floor(elapsed / 120 + 1) * 120;
  sim.update(.033);
 }, elapsed);
 const visibleBosses = () => page.evaluate(() => {
  const { scene } = (window as unknown as { bossTest: { scene: import('phaser').Scene } }).bossTest;
  return scene.children.list.filter(child => {
   const image = child as Phaser.GameObjects.Image;
   return image.visible && image.y >= 165 && image.texture?.key.startsWith('mini-')
    && image.texture.key !== 'mini-enemy-motion' && !image.texture.key.startsWith('mini-motion-');
  }).map(child => (child as Phaser.GameObjects.Image).texture.key).sort();
 });
 await advanceTo(119.99);
 await page.clock.runFor(1680);
 expect(await visibleBosses()).toEqual(['mini-grorm-wolf']);
 await page.screenshot({ path: 'test-results/selected-boss-02-wolf.png' });
 await page.evaluate(() => {
  const { sim } = (window as unknown as { bossTest: { sim: import('../src/game/simulation').GameSimulation } }).bossTest;
  sim.state.enemies = [];
 });
 await advanceTo(239.99);
 await page.clock.runFor(1680);
 expect(await visibleBosses()).toEqual(['mini-grorm-wolf', 'mini-grorm-wolf']);
 await page.screenshot({ path: 'test-results/selected-boss-04-wolves.png' });
 await page.evaluate(() => {
  const { sim } = (window as unknown as { bossTest: { sim: import('../src/game/simulation').GameSimulation } }).bossTest;
  sim.state.enemies = [];
 });
 await advanceTo(359.99);
 await page.clock.runFor(1680);
 const solo = await page.evaluate(() => {
  const { sim } = (window as unknown as { bossTest: { sim: import('../src/game/simulation').GameSimulation } }).bossTest;
  return sim.state.enemies.filter(enemy => enemy.middleWave === 360 && !enemy.entryTarget).map(enemy => enemy.kind);
 });
 expect(solo).toEqual(['briar']);
 expect(await visibleBosses()).toEqual(['mini-flower-ent']);
 await expect(page.locator('#hud #boss-fill, #hud #boss-hud')).toHaveCount(0);
 await page.screenshot({ path: 'test-results/selected-boss-06-ent.png' });
 await page.evaluate(() => {
  const { sim } = (window as unknown as { bossTest: { sim: import('../src/game/simulation').GameSimulation } }).bossTest;
  sim.state.enemies = [];
 });
 await advanceTo(479.99);
 await page.clock.runFor(1680);
 expect(await visibleBosses()).toEqual(['mini-flower-ent', 'mini-flower-ent', 'mini-grorm-wolf', 'mini-grorm-wolf']);
 await page.screenshot({ path: 'test-results/selected-boss-08-mixed.png' });
 await advanceTo(599.99);
 await page.clock.runFor(1680);
 expect(await visibleBosses()).toContain('mini-warden-hydra');
 await expect(page.locator('#hud #boss-fill, #hud #boss-hud')).toHaveCount(0);
 await page.screenshot({ path: 'test-results/warden-health.png' });
 await page.evaluate(() => {
  const { sim } = (window as unknown as { bossTest: { sim: import('../src/game/simulation').GameSimulation } }).bossTest;
  const boss = sim.state.enemies.find(enemy => enemy.kind === 'warden')!;
  if (boss.entryTarget) throw new Error('Warden entrance still active');
  sim.damageEnemy(boss, 1e9);
 });
 await page.clock.runFor(300);
 await expect(page.locator('.result-panel')).toHaveCount(0);
 await expect(page.locator('canvas')).toBeVisible();
 await expect(page.getByRole('status')).toContainText('모르바 격파');
 await expect(page.locator('#campaign-goal')).toHaveText('갈림길 · 이동해 선택');
 await page.clock.runFor(700);
 await expect(page.locator('.victory-banner')).toBeVisible();
 await expect(page.locator('.result-panel')).toHaveCount(0);
 const fallen = await page.evaluate(() => {
  const { scene } = (window as unknown as { bossTest: { scene: { fallenWarden: { visible: boolean; angle: number; texture: { key: string } } } } }).bossTest;
  return { texture: scene.fallenWarden.texture.key, visible: scene.fallenWarden.visible, angle: Math.abs(scene.fallenWarden.angle) };
 });
 expect(fallen.texture).toBe('mini-warden-hydra');
 expect(fallen.visible).toBe(true);
 expect(fallen.angle).toBeGreaterThan(70);
 await page.screenshot({ path: 'test-results/warden-victory-effect.png' });
 await page.clock.runFor(600);
 await page.evaluate(() => {
  const { sim } = (window as unknown as { bossTest: { sim: import('../src/game/simulation').GameSimulation } }).bossTest;
  sim.chooseCrossroad('return');
 });
 await page.clock.runFor(1850);
 await expect(page.locator('.result-panel')).toContainText('모르바 격파');
 expect(await page.evaluate(() => JSON.parse(localStorage.getItem('everpath.save.v1')!).history[0].cleared)).toBe(true);
 await expect(page.getByRole('region', { name: '습득한 스킬' })).toContainText('새벽의 검');
 expect(await page.evaluate(() => JSON.parse(localStorage.getItem('everpath.save.v1')!).history.length)).toBe(1);
});

test('shows the fallen hero, lists the final skill ranks on mobile, and saves defeat once', async ({ page }, testInfo) => {
 await page.clock.install();
 await page.route('**/defeat-effect-test', route => route.fulfill({
  contentType: 'text/html',
  body: '<meta name="viewport" content="width=device-width"><div id="app"></div><script type="module">import "/src/style.css"; import {App} from "/src/ui/app.ts"; window.defeatTest = new App(document.querySelector("#app"));</script>',
 }));
 await page.setViewportSize({ width: 320, height: 568 });
 await page.goto('/defeat-effect-test');
 await page.getByRole('button', { name: '모험 시작' }).click();
 await page.getByRole('button', { name: '숲으로 떠나기' }).click();
 await page.clock.pauseAt(await page.evaluate(() => Date.now() + 250));
 await page.evaluate(() => {
  const { sim } = (window as unknown as { defeatTest: { sim: import('../src/game/simulation').GameSimulation } }).defeatTest;
  sim.state.weaponLevel = 5;
  sim.state.evolved = true;
  sim.state.skills = { whirl: 4, blade: 2, bash: 3, lunge: 2, shield: 1 };
  sim.state.passives = { power: 3, haste: 1, vitality: 2, speed: 1 };
  sim.damagePlayer(sim.state.player.hp);
 });
 await page.clock.runFor(780);
 await expect(page.locator('.defeat-banner')).toContainText('쓰러졌습니다');
 await expect(page.locator('.result-panel')).toHaveCount(0);
 await expect(page.locator('#hp-text')).toContainText(/^0 /);
 await expect(page.locator('canvas')).toBeVisible();
 const readHistory = () => page.evaluate(() => JSON.parse(localStorage.getItem('everpath.save.v1')!).history);
 expect(await readHistory()).toHaveLength(1);
 await page.screenshot({ path: 'test-results/fallen-hero.png' });
 await page.clock.runFor(350);
 await expect(page.locator('.result-panel')).toBeVisible();
 const skills = page.getByRole('region', { name: '습득한 스킬' });
 await expect(skills.getByRole('listitem')).toHaveCount(10);
 await expect(skills.getByRole('listitem').filter({ hasText: '여명의 성검' })).toContainText('진화');
 await expect(skills.getByRole('listitem').filter({ hasText: '휩쓸기' })).toContainText('Lv.4');
 await expect(skills.getByRole('listitem').filter({ hasText: '생명의 뿌리' })).toContainText('Lv.2');
 expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
 expect(await page.locator('.result-panel').evaluate(panel => panel.scrollHeight - panel.clientHeight)).toBeLessThanOrEqual(1);
 await page.clock.runFor(3000);
 expect(await readHistory()).toHaveLength(1);
 await page.screenshot({ path: testInfo.outputPath('result-skill-ranks.png') });
 await page.getByRole('button', { name: '숲 다시 도전' }).click();
 await expect(page.getByRole('button', { name: '숲으로 떠나기' })).toBeVisible();
});
