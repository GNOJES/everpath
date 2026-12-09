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

test('mobile deadeye shows an arrow in flight and a separate impact on the chosen target', async ({ page }, testInfo) => {
 await start(page, 'archer');
 await page.evaluate(() => {
  const { sim } = (window as unknown as FixturePage).openingApp;
  sim.state.enemies = [];
  sim.state.projectiles = [];
  sim.state.timeStopRemaining = 2;
  sim.state.skills.deadeye = 1;
  Object.assign(sim, { attackTimer: 999 });
  const { x, y } = sim.state.player;
  sim.spawnEnemy('brute', x, y - 126)!.hp = 1000;
  sim.spawnEnemy('boss', x, y - 300)!.hp = 1000;
 });
 const read = () => page.evaluate(() => {
  const { sim } = (window as unknown as FixturePage).openingApp;
  return {
   shot: sim.state.projectiles.find(shot => shot.skillShot === 'deadeye')?.kind,
   hit: sim.state.effects.some(effect => effect.kind === 'deadeye'),
   hp: sim.state.enemies.map(enemy => enemy.hp),
  };
 });
 await page.clock.runFor(92);
 expect(await read()).toEqual({ shot: 'arrow', hit: false, hp: [1000, 1000] });
 await page.screenshot({ path: testInfo.outputPath('deadeye-flight.png') });
 await page.clock.runFor(135);
 expect(await read()).toEqual({ shot: undefined, hit: true, hp: [1000, 910] });
 await page.screenshot({ path: testInfo.outputPath('deadeye-impact.png') });
});

test('mobile archer renders the revised bows and three arrow rain waves', async ({ page }, testInfo) => {
 await start(page, 'archer');
 const targetId = await page.evaluate(() => {
  const { sim } = (window as unknown as FixturePage).openingApp;
  sim.state.enemies = [];
  sim.state.projectiles = [];
  sim.state.skills.rain = 1;
  sim.state.skills.windWard = 1;
  Object.assign(sim, { attackTimer: 0, spawnTimer: 999 });
  const { x, y } = sim.state.player;
  const target = sim.spawnEnemy('skeleton', x + 98, y - 62)!;
  target.speed = 0;
  target.timer = 999;
  target.hp = target.maxHp = 1000;
  return target.id;
 });
 await page.clock.runFor(120);
 const rain = () => page.evaluate(id => {
  const { sim } = (window as unknown as FixturePage).openingApp;
  return {
   arrow: sim.state.projectiles.some(shot => shot.kind === 'arrow'),
   hp: sim.state.enemies.find(enemy => enemy.id === id)?.hp,
   waves: sim.state.hazards.find(hazard => hazard.kind === 'rain')?.wavesLeft,
  };
 }, targetId);
 expect(await rain()).toEqual({ arrow: true, hp: 1000, waves: 3 });
 await page.screenshot({ path: testInfo.outputPath('archer-bows-and-arrow.png') });
 await page.evaluate(() => {
  const { sim } = (window as unknown as FixturePage).openingApp;
  sim.state.projectiles = [];
  Object.assign(sim, { attackTimer: 999 });
 });
 for (const [time, hits] of [[360, 1], [400, 2], [400, 3]]) {
  await page.clock.runFor(time);
  expect((await rain()).hp).toBeCloseTo(1000 - 9.6 * hits);
 }
 await page.screenshot({ path: testInfo.outputPath('arrow-rain-third-wave.png') });
 await page.locator('.hud-loadout').tap();
 await page.getByText('화살비', { exact: true }).tap();
 const details = page.locator('details[open]');
 await expect(details).toContainText('낙하당 피해 9.6');
 await expect(details).toContainText('3회 합계 28.8');
});

test('mobile basic weapon cards and pause details explain each hero’s evolution', async ({ page }, testInfo) => {
 for (const [hero, name, passive] of [
  ['warrior', '새벽의 검', '강인한 일격'], ['archer', '바람의 활', '신속한 손놀림'], ['mage', '별빛 지팡이', '생명의 뿌리'],
 ] as const) {
  await start(page, hero);
  await page.evaluate(async () => {
   const { sim } = (window as unknown as FixturePage).openingApp;
   const { availableUpgrades } = await import('../src/game/progression');
   const options = availableUpgrades(sim.state);
   sim.state.choices = [options.find(option => option.id === 'weapon')!, ...options.filter(option => option.id.startsWith('skill:')).slice(0, 2)];
   sim.state.status = 'upgrade';
  });
  await page.clock.runFor(50);
  const conditions = `${name} 5단계, ${passive} 3단계 이상`;
  const card = page.locator('.upgrade-card[data-id="weapon"]');
  await expect(card.locator('.upgrade-evolution-hint')).toHaveText(conditions);
  await expect(page.locator('.upgrade-card').last()).toBeInViewport({ ratio: 1 });
  if (hero === 'archer') await page.screenshot({ path: testInfo.outputPath('upgrade-weapon-evolution.png') });
  await page.getByRole('button', { name: '보유 스킬', exact: true }).tap();
  const weapon = page.locator('.pause-skills details').first();
  await weapon.locator('summary').tap();
  await expect(weapon.locator('.pause-skill-detail p').last()).toHaveText(conditions);
  await page.getByRole('button', { name: '강화 선택으로 돌아가기' }).tap();
  await card.tap();
  await page.locator('[data-action="pause"]').tap();
  await weapon.locator('summary').tap();
  await expect(weapon.locator('.pause-skill-detail p').last()).toHaveText(conditions);
  if (hero === 'archer') await page.screenshot({ path: testInfo.outputPath('pause-weapon-evolution.png') });
 }
});

test('mobile title party uses the battle hero sheets after returning from an expedition', async ({ page }, testInfo) => {
 await start(page, 'archer');
 await page.locator('[data-action="pause"]').tap();
 await page.getByRole('button', { name: '원정 종료 · 원정 마치고 타이틀로' }).tap();
 await expect(page.getByRole('button', { name: '모험 시작' })).toBeVisible();
 await page.clock.runFor(70);
 const heroes = await page.evaluate(() => {
  const { scene } = (window as unknown as FixturePage).openingApp;
  return scene.children.list
   .filter(child => child.type === 'Image')
   .map(child => child as Phaser.GameObjects.Image)
   .filter(image => image.visible && /^(field-|mini-motion-)/.test(image.texture.key))
   .map(image => [image.texture.key, Number(image.frame.name)])
   .sort((a, b) => String(a[0]).localeCompare(String(b[0])));
 });
 expect(heroes).toEqual([['mini-motion-archer', 0], ['mini-motion-mage', 0], ['mini-motion-warrior', 7]]);
 await page.screenshot({ path: testInfo.outputPath('title-party.png') });
});

test('Morva ring tell and volley agree through two full pattern cycles', async ({ page }) => {
 await start(page, 'warrior');
 const results = await page.evaluate(async () => {
  const { sim, scene } = (window as unknown as FixturePage).openingApp;
  const { renderMiniBossTell } = await import('../src/game/mini-enemies');
  const gfx = (scene as unknown as { hazardFx: Phaser.GameObjects.Graphics }).hazardFx;
  const mark = gfx.fillTriangle.bind(gfx);
  const results = [];
  for (const enraged of [false, true]) {
   const turns = [];
   sim.state.enemies = [];
   const boss = sim.spawnEnemy('warden', 216, 210)!;
   Object.assign(sim, { spawnTimer: 999, attackTimer: 999 });
   if (enraged) boss.hp = boss.maxHp / 2;
   for (let turn = 0; turn < 8; turn++) {
    let spokes = 0;
    boss.timer = .3;
    gfx.fillTriangle = (...args) => { spokes++; return mark(...args); };
    renderMiniBossTell(gfx, boss);
    gfx.fillTriangle = mark;
    sim.state.projectiles = [];
    sim.state.hazards = [];
    boss.timer = 0;
    sim.update(.01);
    if ((boss.phase as string) === 'warn') {
     boss.timer = 0;
     sim.update(.01);
    }
    turns.push([spokes, sim.state.projectiles.filter(shot => shot.sprite === 'warden-thorn').length]);
   }
   results.push(turns);
  }
  return results;
 });
 expect(results).toEqual([10, 14].map(count => [[0, 0], [0, 5], [count, count], [0, 2], [0, 0], [0, 5], [count, count], [0, 2]]));
});

test('boss telegraph boundaries match the rectangular vines and fan sector', async ({ page }) => {
 await start(page, 'warrior');
 const geometry = await page.evaluate(async () => {
  const { sim, scene } = (window as unknown as FixturePage).openingApp;
  const { renderMiniBossTell, renderMiniBossHazard } = await import('../src/game/mini-enemies');
  const gfx = (scene as unknown as { hazardFx: Phaser.GameObjects.Graphics }).hazardFx;
  const rects: number[][] = [], arcs: number[][] = [];
  const fill = gfx.fillRect.bind(gfx), arc = gfx.arc.bind(gfx);
  gfx.fillRect = (...args) => { rects.push(args); return fill(...args); };
  gfx.arc = (...args) => { arcs.push(args.slice(0, 5) as number[]); return arc(...args); };
  for (const horizontal of [true, false]) {
   renderMiniBossHazard(gfx, { id: 1, owner: 'enemy', kind: 'vines', x: 200, y: 280,
    horizontal, delay: .3, life: 1.4, radius: 18, damage: 1, fired: false }, .65);
  }
  const boss = sim.spawnEnemy('warden', 216, 240)!;
  Object.assign(boss, { phase: 'warn', timer: .45, aim: { x: 1, y: 0 } });
  renderMiniBossTell(gfx, boss);
  gfx.fillRect = fill;
  gfx.arc = arc;
  return { rects, arcs };
 });
 expect(geometry.rects).toEqual(expect.arrayContaining([[128, 262, 144, 36], [182, 208, 36, 144]]));
 expect(geometry.arcs).toEqual(expect.arrayContaining([[216, 240, 257, -.42, .42]]));
});

for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }]) {
 test(`captures seeded combat effects and performance at ${viewport.width}×${viewport.height}`, async ({ page }, testInfo) => {
  await page.setViewportSize(viewport);
  const capture = (name: string) => page.screenshot({ path: testInfo.outputPath(`${name}.png`) });
  const snapshots = [];
  for (const hero of ['mage', 'warrior', 'archer'] as const) {
   await start(page, hero);
   await page.evaluate(() => {
    const { sim } = (window as unknown as FixturePage).openingApp;
    const s = sim.state;
    Object.assign(sim, { random: () => .5, spawnTimer: 999, attackTimer: 0 });
    s.enemies = []; s.projectiles = []; s.effects = []; s.hazards = []; s.groundFields = [];
    s.elapsed = 242; s.nextBoss = Infinity;
    const y = s.player.y - 70;
    for (const dx of [-31, 0, 43]) {
     const enemy = sim.spawnEnemy('brute', s.player.x + dx, y + dx * .2)!;
     enemy.hp = enemy.maxHp = 1600; enemy.speed = 0;
    }
   });
   if (hero === 'mage') {
    await page.clock.runFor(100);
    await capture('mage-basic-after-4m');
    await page.evaluate(() => {
     const { sim } = (window as unknown as FixturePage).openingApp;
     Object.assign(sim, { attackTimer: 0 });
     Object.assign(sim.state, { projectiles: [], evolved: true, weaponLevel: 5 });
    });
    await page.clock.runFor(202);
    await capture('mage-evolution');
    await page.evaluate(() => {
     const { sim } = (window as unknown as FixturePage).openingApp;
     sim.state.skills = { prism: 3, duskSeal: 3, frost: 2 };
    });
   } else if (hero === 'warrior') {
    await page.evaluate(() => {
     const { sim } = (window as unknown as FixturePage).openingApp;
     sim.state.skills = { lunge: 3, twinCut: 3, whirl: 2 };
    });
   } else {
    await page.evaluate(() => {
     const { sim } = (window as unknown as FixturePage).openingApp;
     sim.state.skills = { pierce: 3, forkShot: 3, windWard: 2 };
     const { x, y } = sim.state.player;
     sim.state.projectiles.push({ id: 800, x: x - 120, y: y + 17, vx: 135, vy: 0,
      kind: 'enemy', sprite: 'enemy-arrow', hit: new Set(), life: 2, damage: 10, radius: 4, pierce: 1 });
    });
   }
   await page.clock.runFor(130);
   await capture(`${hero}-combined`);
   snapshots.push(await page.evaluate(() => {
    const { sim } = (window as unknown as FixturePage).openingApp;
    const s = sim.state;
    return { hero: s.hero, enemies: s.enemies.map(({ hp, x, y }) => [hp, x, y].map(v => +v.toFixed(3))),
     shots: s.projectiles.map(({ kind, damage, skillShot, evolution }) => [kind, damage, skillShot, evolution]) };
   }));
  }
  await page.evaluate(() => {
   const { sim } = (window as unknown as FixturePage).openingApp;
   const s = sim.state;
   Object.assign(sim, { spawnTimer: 999, attackTimer: 999 });
   Object.assign(s, { elapsed: 480, nextBoss: Infinity, skills: {}, enemies: [], projectiles: [], hazards: [], effects: [] });
   s.player.hp = s.player.maxHp = 2000;
   for (const x of [138, 296]) {
    const wolf = sim.spawnEnemy('boss', x, 344)!;
    Object.assign(wolf, { timer: .9, phase: 'warn', aim: { x: x < 200 ? .42 : -.42, y: .907 } });
   }
   for (const [x, flowerSupport] of [[111, true], [327, false]] as const) {
    const ent = sim.spawnEnemy('briar', x, 430)!;
    Object.assign(ent, { timer: 0, flowerSupport });
   }
  });
  await page.clock.runFor(510);
  await capture('8m-mixed-signals');
  await page.clock.runFor(440);
  await capture('8m-vines-release');

  await page.evaluate(() => {
   const { sim } = (window as unknown as FixturePage).openingApp;
   const s = sim.state;
   Object.assign(s, { elapsed: 609, finalSpawned: true, enemies: [], projectiles: [], hazards: [], effects: [] });
   const boss = sim.spawnEnemy('warden', s.player.x - 64, 340)!;
   Object.assign(boss, { timer: .35, phase: 'warn', aim: { x: .4, y: .916515139 }, wardenAttack: 2 });
  });
  await page.clock.runFor(110);
  await capture('10m-fan-tell');
  await page.clock.runFor(260);
  await capture('10m-fan-release');
  await page.evaluate(() => {
   const { sim } = (window as unknown as FixturePage).openingApp;
   const s = sim.state;
   Object.assign(s.enemies[0], { timer: .4, wardenAttack: 2, hp: s.enemies[0].maxHp / 2 });
   const shaman = sim.spawnEnemy('shaman', 60, 420)!;
   shaman.timer = 0;
   sim.speedMultiplier = 2;
  });
  await page.clock.runFor(80);
  await capture('10m-ring-and-poison');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.runFor(160);
  await capture('10m-ring-2x-reduced-motion');
  await page.evaluate(() => {
   const { sim } = (window as unknown as FixturePage).openingApp;
   sim.state.hazards = [];
   sim.state.projectiles = [];
   Object.assign(sim.state.enemies[0], { timer: 0, wardenAttack: 3, phase: 'chase' });
  });
  await page.clock.runFor(96);
  await capture('10m-diagonal-2x-reduced-motion');
  const metrics = await page.context().newCDPSession(page);
  await metrics.send('Performance.enable');
  const taskDuration = async () => (await metrics.send('Performance.getMetrics')).metrics
   .find(metric => metric.name === 'TaskDuration')!.value;
  const before = await taskDuration();
  const frames = await page.evaluate(() => {
   const { sim, scene } = (window as unknown as FixturePage).openingApp;
   const frame = (scene as unknown as { update(time: number, delta: number): void }).update.bind(scene);
   const { x, y } = sim.state.player;
   sim.state.skills = { pierce: 4, windWard: 4, rain: 4, blastArrow: 4, ricochet: 4 };
   Object.assign(sim, { random: () => .5, spawnTimer: 999 });
   for (let i = 0; i < 32; i++) {
    const enemy = sim.spawnEnemy(i % 4 ? 'brute' : 'skeleton', 55 + (i * 31) % 320, y - 45 - (i * 41) % 250)!;
    enemy.hp = enemy.maxHp = 500;
   }
   for (let i = 0; i < 24; i++) {
    sim.state.projectiles.push({ id: 900 + i, x: x - 160 + (i * 32) % 310, y: y - 130 - (i * 19) % 190,
     vx: i % 2 ? 36 : -36, vy: 90, kind: 'enemy', sprite: 'warden-thorn', hit: new Set(),
     life: 2, damage: 10, radius: 4, pierce: 1 });
   }
   for (let i = 0; i < 110; i++) frame(i * (1000 / 60), 1000 / 60);
   return 110;
  });
  const taskMsPerUpdate = ((await taskDuration()) - before) * 1000 / frames;
  await metrics.detach();
  expect(taskMsPerUpdate).toBeGreaterThan(0);
  const performance = { taskMsPerUpdate };
  await writeFile(testInfo.outputPath('comparison.json'), JSON.stringify({ snapshots, performance }, null, 2));
 });
}
