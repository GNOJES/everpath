import { expect, test, type Page } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import type Phaser from 'phaser';
import type { GameSimulation } from '../src/game/simulation';
import type { CombatFeedback, HeroId } from '../src/game/types';

type Fixture = {
 sim: GameSimulation;
 scene: {
  children: { list: Phaser.GameObjects.GameObject[] };
  falls: Map<unknown, number>;
  audio: { hurt(cause?: string): void };
 };
};
type FixturePage = Window & { openingApp: Fixture; feedbackEvents: string[]; openingComparison(hero: HeroId): unknown };

test.use({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
const preparedPages = new WeakSet<Page>();

async function start(page: Page, hero: HeroId, classic = false) {
 if (preparedPages.has(page)) await page.clock.resume();
 else {
  await page.clock.install();
  preparedPages.add(page);
 }
 await page.route('**/opening-feedback-check*', route => route.fulfill({
  contentType: 'text/html',
  body: `<meta name="viewport" content="width=device-width, initial-scale=1"><div id="app"></div><script type="module">
  import "/src/style.css";
  import {App} from "/src/ui/app.ts";
  import {GameSimulation} from "/src/game/simulation.ts";
  import {parseSave} from "/src/game/save.ts";
  import {Pilot, chooseAbility, seededRandom} from "/tests/helpers/playtest.ts";
  const app = window.openingApp = new App(document.querySelector("#app"));
  window.openingComparison = hero => {
   const sim = new GameSimulation(hero, parseSave(null), seededRandom(42));
   app.scene.setRun(sim);
   const s = sim.state, pilot = new Pilot('reactive'), choices = [];
   let direction = {x:0, y:0}, opening, grorm = false;
   for (let frame = 0; frame < 180 * 30 && s.status === 'running'; frame++) {
    if (frame % 3 === 0) direction = pilot.direction(s);
    sim.update(1 / 30, direction);
    if (s.elapsed >= 120 && !opening) opening = {hp:s.player.hp, kills:s.kills, level:s.level, gold:s.gold};
    grorm ||= s.enemies.some(enemy => enemy.middleWave === 120);
    while (s.status === 'upgrade') {
     const pick = chooseAbility(s, 'balanced');
     choices.push([s.elapsed, s.choices.map(choice => choice.id), pick]);
     sim.chooseUpgrade(pick);
    }
   }
   app.scene.setRun(app.sim);
   return {opening, grorm, choices, elapsed:s.elapsed, status:s.status, hp:s.player.hp, kills:s.kills, bosses:s.bosses, gold:s.gold};
  };
  </script>`,
 }));
 await page.goto(classic ? '/opening-feedback-check?combat=classic' : '/opening-feedback-check');
 await page.getByRole('button', { name: '모험 시작' }).tap();
 await page.locator('[data-hero="' + hero + '"]').tap();
 await page.getByRole('button', { name: '숲으로 떠나기' }).tap();
 await page.clock.pauseAt(await page.evaluate(() => Date.now() + 40));
 await page.evaluate(() => {
  const f = window as unknown as FixturePage;
  const original = f.openingApp.sim.onFeedback!;
  f.feedbackEvents = [];
  f.openingApp.sim.onFeedback = (event: CombatFeedback) => {
   if (event.kind === 'strike') f.feedbackEvents.push(event.style);
   if (event.kind === 'hurt') f.feedbackEvents.push(event.cause);
   original(event);
  };
 });
}

const visibleText = (page: Page) => page.evaluate(() => {
 const { scene } = (window as unknown as FixturePage).openingApp;
 return scene.children.list.filter(child => child.type === 'Text' && (child as Phaser.GameObjects.Text).visible)
  .map(child => (child as Phaser.GameObjects.Text).text);
});

test('classic and polished openings match with the same seed and steering for all heroes', async ({ page }, testInfo) => {
 const compare = () => page.evaluate(() => {
  const { openingComparison } = window as unknown as FixturePage;
  return (['warrior', 'archer', 'mage'] as const).map(hero => openingComparison(hero));
 });
 await start(page, 'warrior', true);
 const classic = await compare();
 await start(page, 'warrior');
 const polished = await compare();
 expect(polished).toEqual(classic);
 expect(polished).toEqual(Array(3).fill(expect.objectContaining({ grorm: true, opening: expect.any(Object) })));
 const path = testInfo.outputPath('comparison.json');
 await writeFile(path, JSON.stringify(polished, null, 2));
 await testInfo.attach('same-seed-opening-comparison', { path, contentType: 'application/json' });
});

test('mobile A/B shows a bright hit and a brief defeated actor, with distinct hurt cues', async ({ page }, testInfo) => {
 for (const classic of [true, false]) {
  await start(page, 'warrior', classic);
  const mode = classic ? 'classic' : 'polished';
  await page.evaluate(() => {
   const { sim } = (window as unknown as FixturePage).openingApp;
   sim.state.enemies = [];
   const enemy = sim.spawnEnemy('slime', 216, 365)!;
   enemy.speed = 0;
   sim.damageEnemy(enemy, 1, 0);
  });
  await page.clock.runFor(34);
  const flash = await page.evaluate(() => {
   const { scene } = (window as unknown as FixturePage).openingApp;
   return scene.children.list.filter(child => child.type === 'Image').some(child => {
    const image = child as Phaser.GameObjects.Image;
    return image.visible && image.texture.key === 'mini-enemy-motion' && image.tintMode === 1;
   });
  });
  expect(flash).toBe(!classic);
  await page.screenshot({ path: testInfo.outputPath(mode + '-enemy-hit.png') });
  await page.evaluate(() => {
   const { sim } = (window as unknown as FixturePage).openingApp;
   const enemy = sim.state.enemies[0];
   sim.damageEnemy(enemy, enemy.hp, 0);
  });
  await page.clock.runFor(85);
  expect(await page.evaluate(() => (window as unknown as FixturePage).openingApp.scene.falls.size)).toBe(classic ? 0 : 1);
  await page.screenshot({ path: testInfo.outputPath(mode + '-enemy-defeat.png') });
  const cues = await page.evaluate(() => {
   const { sim, scene } = (window as unknown as FixturePage).openingApp;
   const causes: (string | undefined)[] = [];
   const hurt = scene.audio.hurt.bind(scene.audio);
   scene.audio.hurt = cause => { causes.push(cause); hurt(cause); };
   for (const cause of ['contact', 'projectile', 'charge', 'ground'] as const) {
    sim.state.player.invincible = 0;
    sim.damagePlayer(1, cause, { x: 214, y: 300 });
   }
   return causes;
  });
  expect(cues).toEqual(classic ? [] : ['contact', 'projectile', 'charge', 'ground']);
 }
});
const events = (page: Page) => page.evaluate(() => (window as unknown as FixturePage).feedbackEvents);

for (const [hero, hit] of [['warrior', 'sword'], ['archer', 'arrow'], ['mage', 'magic']] as const) {
 test(`${hero}: confirms a real basic weapon hit by default in Mini World`, async ({ page }) => {
  await start(page, hero);
  await page.evaluate(() => {
   const { sim } = (window as unknown as FixturePage).openingApp;
   sim.state.enemies = [];
   const { x, y } = sim.state.player;
   sim.spawnEnemy('slime', x, y - 78);
  });
  await page.clock.runFor(570);
  expect(await events(page)).toContain(hit);
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(568);
 });
}

test('renders normal and heavy enemy recoil without moving their collision positions', async ({ page }, testInfo) => {
 await start(page, 'mage');
 await page.evaluate(() => {
  const { sim } = (window as unknown as FixturePage).openingApp;
  sim.state.enemies = [];
  sim.state.timeStopRemaining = 1;
  const normal = sim.spawnEnemy('brute', 120, 260)!;
  const heavy = sim.spawnEnemy('brute', 280, 260)!;
  sim.damageEnemy(normal, 1, 0, { angle: 0 });
  sim.damageEnemy(heavy, 1, 0, { angle: 0, heavy: true });
 });

 const positions = () => page.evaluate(() => {
  const { sim, scene } = (window as unknown as FixturePage).openingApp;
  const sprites = scene.children.list.filter((child): child is Phaser.GameObjects.Image =>
   child.type === 'Image' && (child as Phaser.GameObjects.Image).visible &&
   (child as Phaser.GameObjects.Image).texture.key === 'mini-enemy-motion');
  return { collision: sim.state.enemies.map(enemy => enemy.x), rendered: sprites.map(sprite => sprite.x).sort((a, b) => a - b) };
 });
 await page.clock.runFor(20);
 const first = await positions();
 expect(first.collision).toEqual([120, 280]);
 expect(first.rendered[0]).toBeGreaterThan(120);
 expect(first.rendered[1] - 280).toBeGreaterThan(first.rendered[0] - 120);
 await page.screenshot({ path: testInfo.outputPath('enemy-recoil.png'), timeout: 3500 });

 await page.clock.runFor(100);
 const recovery = await positions();
 expect(recovery.rendered[0]).toBeCloseTo(120, 1);
 expect(recovery.rendered[1]).toBeGreaterThan(280);
 await page.clock.runFor(100);
 expect(await positions()).toEqual({ collision: [120, 280], rendered: [120, 280] });
});

test('Grorm warning, hit, and earned chest use graphics and +150G without instruction text boxes', async ({ page }, testInfo) => {
 await start(page, 'warrior');
 await page.evaluate(() => {
  const { sim } = (window as unknown as FixturePage).openingApp;
  const s = sim.state;
  s.elapsed = 119.99;
  s.enemies = [];
  sim.update(.02);
  const grorm = s.enemies.find(e => e.middleWave === 120)!;
  const p = s.player;
  p.x = 215; p.y = 480;
  grorm.x = p.x; grorm.y = p.y - 150; grorm.timer = .02; grorm.entryTarget = undefined;
 });
 await page.clock.runFor(420);
 const warnTexts = await visibleText(page);
 expect(warnTexts.some(text => text.includes('피하기') || text.includes('돌진'))).toBe(false);
 await page.screenshot({ path: testInfo.outputPath('grorm-warning.png'), timeout: 3500 });

 await page.clock.runFor(1240);
 expect(await events(page)).toContain('charge');
 const hitTexts = await visibleText(page);
 expect(hitTexts.some(text => text.includes('피격') || text.includes('충돌'))).toBe(false);
 await page.screenshot({ path: testInfo.outputPath('grorm-hit.png'), timeout: 3500 });

 const goldBefore = await page.evaluate(() => {
  const { sim } = (window as unknown as FixturePage).openingApp;
  const s = sim.state;
  const grorm = s.enemies.find(e => e.middleWave === 120)!;
  grorm.x = 240; grorm.y = 333;
  sim.damageEnemy(grorm, grorm.hp, 0);
  while (s.choices.length) sim.chooseUpgrade(s.choices[0].id);
  return s.gold;
 });
 await page.clock.runFor(150);
 const chestTexts = await visibleText(page);
 expect(chestTexts.some(text => text.includes('보물 상자') || text.includes('다가가기'))).toBe(false);
 await page.screenshot({ path: testInfo.outputPath('grorm-chest.png'), timeout: 3500 });

 await page.evaluate(() => {
  const { sim } = (window as unknown as FixturePage).openingApp;
  const s = sim.state;
  const chest = s.pickups.find(item => item.kind === 'chest')!;
  s.player.x = chest.x;
  s.player.y = chest.groundY + s.scroll;
 });
 await page.clock.runFor(100);
 const rewardText = await visibleText(page);
 expect(rewardText).toContain('+150G');
 expect(rewardText.some(text => text.includes('중간보스 보물') || text.includes('보물 획득'))).toBe(false);
 expect(await page.evaluate(() => (window as unknown as FixturePage).openingApp.sim.state.gold)).toBe(goldBefore + 150);
 await page.screenshot({ path: testInfo.outputPath('grorm-reward.png'), timeout: 3500 });
});

test('hit feedback records projectiles, ground circles, and contact without canvas text boxes', async ({ page }) => {
 await start(page, 'mage');
 const trigger = (kind: 'projectile' | 'ground' | 'contact') => page.evaluate(kind => {
  const { sim } = (window as unknown as FixturePage).openingApp;
  const s = sim.state, { x, y } = s.player;
  s.enemies = []; s.hazards = []; s.projectiles = []; s.player.invincible = 0;
  if (kind === 'projectile') s.projectiles.push({
   id: 50_000, x: x - 8, y, vx: 150, vy: 0, kind: 'enemy', radius: 4, damage: 10, life: 1, pierce: 1, hit: new Set(),
  });
  if (kind === 'ground') s.hazards.push({
   id: 50_001, x, y, radius: 38, delay: 0, life: .45, damage: 11, owner: 'enemy', kind: 'slam', fired: false,
  });
  if (kind === 'contact') sim.spawnEnemy('slime', x - 16, y);
 }, kind);
 for (const kind of ['projectile', 'ground', 'contact'] as const) {
  await trigger(kind);
  await page.clock.runFor(90);
  expect(await events(page)).toContain(kind);
  const texts = await visibleText(page);
  expect(texts.some(text => text.includes('피격') || text.includes('충돌'))).toBe(false);
 }
});

test('keeps hurt feedback and multi-chest markers active at 4 minutes without text boxes', async ({ page }) => {
 await start(page, 'archer');
 await page.evaluate(() => {
  const { sim } = (window as unknown as FixturePage).openingApp;
  const s = sim.state;
  s.elapsed = 239.99;
  s.nextBoss = 240;
  s.enemies = []; s.hazards = []; s.projectiles = []; s.player.invincible = 0;
  sim.update(.02);
  s.projectiles.push({
   id: 60_000, x: s.player.x - 8, y: s.player.y, vx: 150, vy: 0, kind: 'enemy', radius: 4, damage: 10, life: 1, pierce: 1, hit: new Set(),
  });
  for (const boss of s.enemies.filter(e => e.middleWave === 240)) {
   sim.damageEnemy(boss, boss.hp, 0);
   while (s.choices.length) sim.chooseUpgrade(s.choices[0].id);
  }
  // Keep randomly offered defenses from absorbing the projectile in this hurt-feedback fixture.
  s.skills.windWard = 0;
  s.skills.shield = 0;
  s.passives.speed = 0;
  s.player.shield = 0;
  s.player.invincible = 0;
 });
 await page.clock.runFor(90);
 expect(await events(page)).toContain('projectile');
 const chests = await page.evaluate(() => {
  const { sim } = (window as unknown as FixturePage).openingApp;
  return sim.state.pickups.filter(p => p.kind === 'chest').length;
 });
 expect(chests).toBe(2);
 expect((await visibleText(page)).some(t => t.includes('피격') || t.includes('보물 상자'))).toBe(false);
});

test('upgrade loadout returns to the same cards without consuming time or replaying the entrance', async ({ page }, testInfo) => {
 await start(page, 'mage');
 await page.evaluate(() => {
  const { sim } = (window as unknown as FixturePage).openingApp;
  sim.state.skills.frost = 1;
  sim.state.rerolls = 1;
  sim.gainXp(sim.state.xpNext);
 });
 await page.clock.runFor(34);
 const snapshot = () => page.evaluate(() => {
  const { elapsed, rerolls, choices } = (window as unknown as FixturePage).openingApp.sim.state;
  return { elapsed, rerolls, choices };
 });
 const before = await snapshot();
 await expect(page.locator('.upgrade-entrance')).toHaveCount(1);
 await page.locator('.upgrade-entrance').evaluate(element => {
  for (const animation of element.getAnimations({ subtree: true })) {
   animation.pause();
   animation.currentTime = 220;
  }
 });
 expect(Number(await page.locator('.upgrade-entrance i').first().evaluate(element => getComputedStyle(element).opacity))).toBeGreaterThan(.3);
 await page.screenshot({ path: testInfo.outputPath('upgrade-entrance.png') });
 await page.getByRole('button', { name: '보유 스킬', exact: true }).tap();
 await page.getByText('냉기 오라', { exact: true }).tap();
 await expect(page.getByText('오라 반경 124')).toBeVisible();
 await page.screenshot({ path: testInfo.outputPath('upgrade-loadout.png') });
 await page.clock.runFor(600);
 await page.getByRole('button', { name: '강화 선택으로 돌아가기' }).tap();
 await expect(page.locator('.upgrade-card')).toHaveCount(3);
 await expect(page.locator('.upgrade-entrance')).toHaveCount(0);
 expect(await snapshot()).toEqual(before);
 await page.getByRole('button', { name: '보유 스킬', exact: true }).tap();
 await page.keyboard.press('Escape');
 await expect(page.locator('.upgrade-card')).toHaveCount(3);
 expect(await snapshot()).toEqual(before);
 expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(568);
});

test('caps crowd defeat animation at 2× and respects reduced motion', async ({ page }) => {
 await start(page, 'warrior');
 const defeatCrowd = () => page.evaluate(() => {
  const { sim, scene } = (window as unknown as FixturePage).openingApp;
  sim.speedMultiplier = 2;
  sim.state.xpNext = 9999;
  for (let index = 0; index < 24; index++) {
   const enemy = sim.spawnEnemy('slime', 125 + (index % 8) * 25, 230 + Math.floor(index / 8) * 25)!;
   sim.damageEnemy(enemy, enemy.hp, 0);
  }
  return scene.falls.size;
 });
 expect(await defeatCrowd()).toBe(12);
 await page.clock.runFor(240);
 expect(await page.evaluate(() => (window as unknown as FixturePage).openingApp.scene.falls.size)).toBe(0);
 await page.emulateMedia({ reducedMotion: 'reduce' });
 expect(await defeatCrowd()).toBe(0);
 await page.evaluate(() => {
  const { sim } = (window as unknown as FixturePage).openingApp;
  sim.gainXp(sim.state.xpNext);
 });
 await page.clock.runFor(34);
 await expect(page.locator('.upgrade-entrance')).toBeHidden();
 await expect(page.locator('.upgrade-card').first()).toBeVisible();
});

test('mobile header shows the build and opens the same pause skill menu', async ({ page }, testInfo) => {
 await start(page, 'mage');
 await page.evaluate(() => {
  const { sim } = (window as unknown as FixturePage).openingApp;
  sim.state.skills = { frost: 2, chain: 2, fire: 1, gravity: 3, prism: 1 };
  sim.state.passives = { power: 1, speed: 1, haste: 1, vitality: 1 };
 });
 await page.locator('[data-action=pause]').tap();
 await page.getByRole('button', { name: '모험 계속하기' }).tap();
 const loadout = page.getByRole('button', { name: '보유 스킬과 일시정지' });
 await expect(loadout.locator('span[title]')).toHaveCount(10);
 const widths = await page.evaluate(() => {
  const lastIcon = document.querySelector('.hud-loadout span[title]:last-child')!.getBoundingClientRect();
  const time = document.querySelector('.hud-time')!.getBoundingClientRect();
  return { iconRight: lastIcon.right, timeLeft: time.left, width: document.documentElement.scrollWidth };
 });
 expect(widths.iconRight).toBeLessThan(widths.timeLeft);
 expect(widths.width).toBe(320);
 await page.screenshot({ path: testInfo.outputPath('hud-loadout.png') });
 await loadout.tap();
 await expect(page.getByRole('heading', { name: '일시정지' })).toBeVisible();
 const skill = page.locator('.pause-skills details').filter({ hasText: '중력장' });
 await expect(skill.locator('summary')).toContainText('Lv.3 / 4');
 await skill.locator('summary').tap();
 await expect(skill.getByText('흡인 0.55초')).toBeVisible();
});

test('boss waves appear without a banner and play distinct defeat styles', async ({ page }, testInfo) => {
 for (const minute of [4, 6, 8, 10]) {
  await start(page, 'warrior');
  const outcome = await page.evaluate(minute => {
   const { sim } = (window as unknown as FixturePage).openingApp;
   const at = minute * 60;
   sim.state.elapsed = at - .01;
   sim.state.nextBoss = at;
   sim.update(.02);
   const wave = sim.state.enemies.filter(enemy => enemy.middleWave === at || (minute === 10 && enemy.kind === 'warden'));
   const announcements = sim.state.effects.filter(effect => effect.text?.includes('등장')).length;
   const boss = wave[0];
   boss.x = 216;
   boss.y = 310;
   delete boss.entryTarget;
   sim.damageEnemy(boss, boss.hp, 0);
   return { announcements, style: sim.state.effects.find(effect => effect.kind === 'boss-death')?.bossMinute };
  }, minute);
  expect(outcome).toEqual({ announcements: 0, style: minute });
  await page.clock.runFor(245);
  await page.screenshot({ path: testInfo.outputPath('defeat-' + minute + '.png') });
 }
});

test('mobile gravity draws an observable pull before targets reach one point', async ({ page }, testInfo) => {
 await start(page, 'mage');
 const mobId = await page.evaluate(() => {
  const { sim } = (window as unknown as FixturePage).openingApp;
  sim.state.enemies = [];
  sim.state.skills.gravity = 4;
  const boss = sim.spawnEnemy('briar', 253, 310)!;
  const mob = sim.spawnEnemy('brute', 177, 379)!;
  for (const enemy of [boss, mob]) {
   enemy.speed = 0;
   enemy.hp = enemy.maxHp = 1000;
  }
  return mob.id;
 });
 await page.clock.runFor(150);
 const moving = await page.evaluate(id => {
  const { sim } = (window as unknown as FixturePage).openingApp;
  const mob = sim.state.enemies.find(enemy => enemy.id === id)!;
  return { x: mob.x, pulling: Boolean(mob.gravityPull) };
 }, mobId);
 expect(moving.pulling).toBe(true);
 expect(moving.x).toBeGreaterThan(177);
 expect(moving.x).toBeLessThan(253);
 await page.screenshot({ path: testInfo.outputPath('gravity-pull.png') });
 await page.clock.runFor(500);
 expect(await page.evaluate(id => {
  const { sim } = (window as unknown as FixturePage).openingApp;
  return sim.state.enemies.find(enemy => enemy.id === id)?.x;
 }, mobId)).toBeCloseTo(253);
});
