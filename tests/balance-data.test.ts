import { expect, it, vi } from 'vitest';
import { readFileSync, mkdtempSync, cpSync, mkdirSync, symlinkSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import warrior from '../src/data/balance/warrior.json';

it('uses edited hero and skill data for combat, level-up cards and pause details', async () => {
 const data = structuredClone(warrior);
 data.hero.hp = 350;
 data.hero.skillPower = 5.2;
 data.skills.bash.description = '방패 "시험" <밀기>';
 Object.assign(data.skills.bash, { damageMultiplier: 2, unlockLevel: 6 });
 data.skills.bash.effect.knockback = 200;
 vi.resetModules();
 vi.doMock('../src/data/balance/warrior.json', () => ({ default: data }));
 try {
  const { GameSimulation } = await import('../src/game/simulation');
  const { parseSave } = await import('../src/game/save');
  const { availableUpgrades } = await import('../src/game/progression');
  const { upgradeNumbers, renderPauseSkills } = await import('../src/ui/pause-skills');
  const sim = new GameSimulation('warrior', parseSave(null), () => .5);
  const { player } = sim.state;
  expect(player.hp).toBe(350);
  sim.state.level = 5;
  expect(availableUpgrades(sim.state).some(option => option.id === 'skill:bash')).toBe(false);
  sim.state.level = 6;
  const choice = availableUpgrades(sim.state).find(option => option.id === 'skill:bash')!;
  expect(choice.description).toBe(data.skills.bash.description);
  expect(upgradeNumbers(sim, choice)).toContain('10.4');
  sim.state.skills.bash = 1;
  Object.assign(sim, { spawnTimer: 999, attackTimer: 999 });
  const enemy = sim.spawnEnemy('brute', player.x, player.y - 45)!;
  enemy.speed = 0;
  const hp = enemy.hp;
  sim.update(.01);
  const trail = sim.state.effects.find(effect => effect.kind === 'bashImpact')!;
  expect(hp - enemy.hp).toBeCloseTo(10.4);
  expect(trail.y - trail.y2!).toBeCloseTo(204); // plus the normal 4px hit response
  const pause = renderPauseSkills(sim);
  expect(pause).toContain('밀어내는 거리 최대 200');
  expect(pause).toContain('방패 &quot;시험&quot; &lt;밀기&gt;');
 } finally { vi.doUnmock('../src/data/balance/warrior.json'); vi.resetModules(); }
});

it('saves CLI edits atomically and keeps the previous file on invalid input', () => {
 const root = mkdtempSync(join(tmpdir(), 'everpath-balance-'));
 try {
  mkdirSync(join(root, 'scripts'));
  for (const file of ['balance.mjs', 'balance-schema.mjs']) cpSync(resolve('scripts', file), join(root,'scripts',file));
  cpSync(resolve('src/data/balance'), join(root,'src/data/balance'), {recursive:true});
  symlinkSync(resolve('node_modules'), join(root,'node_modules'), 'dir');
  const run = (...args: string[]) => spawnSync(process.execPath,[join(root,'scripts/balance.mjs'),...args],{encoding:'utf8'});
  const file = join(root,'src/data/balance/mage.json');
  expect(run('set','mage','skills.frost.effect.slow.3','0.65').status).toBe(0);
  expect(run('show','mage','skills.frost.effect.slow.3').stdout.trim()).toBe('0.65');
  const saved = readFileSync(file,'utf8');
  const invalid = run('set','mage','skills.frost.effect.slow.3','1.5');
  expect(invalid.status).toBe(1);
  expect(invalid.stderr).toContain('skills.frost.effect.slow.3');
  expect(run('set','mage','skills.frost.description','{typo}').status).toBe(1);
  expect(run('set','mage','hero.unknown','1').status).toBe(1);
  expect(readFileSync(file,'utf8')).toBe(saved);
  expect(run('check').status).toBe(0);
 } finally { rmSync(root,{recursive:true,force:true}); }
});

it('uses the editable monster book to spawn both regular enemies and scheduled bosses', async () => {
 const { default: original } = await import('../src/data/balance/enemies.json');
 const data = structuredClone(original);
 expect(data.units.skeleton.hp).toBe(20);
 data.units.skeleton.hp = 15;
 data.waves.openingWolf.hp = 1300;
 data.waves.openingWolf.damage = 28;
 vi.resetModules();
 vi.doMock('../src/data/balance/enemies.json', () => ({ default: data }));
 try {
  const { GameSimulation } = await import('../src/game/simulation');
  const { parseSave } = await import('../src/game/save');
  const sim = new GameSimulation('warrior', parseSave(null), () => .5);
  expect(sim.spawnEnemy('skeleton', 216, 200)?.maxHp).toBeCloseTo(15 * .86);
  sim.state.elapsed = 119.99;
  sim.update(.02);
  const wolf = sim.state.enemies.find(enemy => enemy.middleWave === 120);
  expect(wolf).toMatchObject({ maxHp: 1300, damage: 28 });
 } finally {
  vi.doUnmock('../src/data/balance/enemies.json');
  vi.resetModules();
 }
});
