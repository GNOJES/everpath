import { it, expect } from 'vitest';
import { GameSimulation } from '../src/game/simulation';
import { parseSave } from '../src/game/save';
import { chooseEnemyKind, spawnInterval } from '../src/game/encounters';
import { BALANCE, CAMPAIGN } from '../src/game/config';
it('holds normal arrivals until 9:45 before tapering to one-third for the final boss entrance', () => {
 expect(spawnInterval(0)).toBeGreaterThan(.85);
 expect(spawnInterval(300)).toBeLessThan(spawnInterval(0));
 for (const t of [65, 120, 240, 360, 480, 585]) expect(Math.abs(spawnInterval(t + .01) - spawnInterval(t - .01))).toBeLessThan(.001);
 const normalLateInterval = BALANCE.minSpawnInterval;
 expect(spawnInterval(570)).toBeCloseTo(normalLateInterval);
 expect(spawnInterval(585)).toBeCloseTo(normalLateInterval);
 expect(spawnInterval(590)).toBeGreaterThan(spawnInterval(585));
 expect(spawnInterval(595)).toBeGreaterThan(spawnInterval(590));
 const halfway = (CAMPAIGN.approachAt + CAMPAIGN.finalAt) / 2;
 expect(normalLateInterval / spawnInterval(halfway)).toBeCloseTo(2 / 3);
 expect(normalLateInterval / spawnInterval(599.999)).toBeCloseTo(1 / 3, 4);
 expect(spawnInterval(600)).toBe(4);
 expect(spawnInterval(670)).toBe(4);
});

it('gives single-target builds time to level before fast enemies build up', () => {
 expect(spawnInterval(0)).toBeGreaterThan(1.3);
 expect(chooseEnemyKind(49.99, () => .95)).toBe('goblin');
 expect(chooseEnemyKind(50, () => .95)).toBe('bat');
 expect(chooseEnemyKind(94.99, () => .95)).toBe('bat');
});

it.each([[0, 12], [180, 11], [600, 13]])('awards brute XP after its death animation at %is', (seconds, xp) => {
 const sim = new GameSimulation('mage', parseSave(null), () => .5);
 sim.state.elapsed = seconds;
 sim.state.nextBoss = Infinity;
 sim.state.xp = sim.state.xpNext - xp;
 const enemy = sim.spawnEnemy('brute', 216, 280)!;
 sim.damageEnemy(enemy, enemy.hp);
 expect(sim.state.level).toBe(1);
 for (let step = 0; step < 6; step++) sim.update(.05);
 expect(sim.state.level).toBe(2);
 expect(sim.state.xp).toBe(0);
 expect(sim.state.status).toBe('upgrade');
});

it('spaces out late shaman arrivals and keeps only one active', () => {
 const sim = new GameSimulation('warrior', parseSave(null), () => .99);
 sim.state.elapsed = 500;
 sim.state.nextBoss = Infinity;
 sim.state.player.hp = sim.state.player.maxHp = 10000;
 sim.spawnEnemy('slime', 20, 30);
 sim.update(.05);
 const first = sim.state.enemies.find(enemy => enemy.kind === 'shaman')!;
 expect(first).toBeDefined();
 for (let i = 0; i < 120; i++) sim.update(.05);
 expect(sim.state.enemies.filter(enemy => enemy.kind === 'shaman' && enemy.hp > 0)).toHaveLength(1);
 sim.damageEnemy(first, 1e9);
 while (sim.state.choices.length) sim.chooseUpgrade(sim.state.choices[0].id);
 for (let i = 0; i < 120; i++) sim.update(.05);
 expect(sim.state.enemies.filter(enemy => enemy.kind === 'shaman' && enemy.hp > 0)).toHaveLength(0);
});

it.each([['warrior'], ['archer'], ['mage']] as const)('refills after an early full clear for %s', hero => {
 const sim = new GameSimulation(hero, parseSave(null), () => .5);
 sim.update(.016);
 const { enemies } = sim.state;
 for (const enemy of enemies.slice(1)) sim.damageEnemy(enemy, enemy.hp);
 for (let i = 0; i < 8; i++) sim.update(.05);
 expect(sim.state.spawned).toBe(8);
 while (sim.state.choices.length) sim.chooseUpgrade(sim.state.choices[0].id);
 sim.damageEnemy(enemies[0], enemies[0].hp);
 for (let i = 0; i < 8; i++) sim.update(.05);
 expect(sim.state.spawned).toBe(9);
});
