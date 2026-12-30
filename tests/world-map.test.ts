import { describe, expect, it } from 'vitest';
import {
 actEnemyScale,
 actMiddleBossSchedule,
 branchNodesFor,
 WORLD_MAP_EDGES,
 WORLD_NODES,
 worldNodeById,
} from '../src/game/world-map';
import {
 applyBlessing,
 applyRelic,
 BLESSINGS,
 RELICS,
 rollRelics,
} from '../src/game/relics';
import { GameSimulation } from '../src/game/simulation';
import { parseSave } from '../src/game/save';

describe('fixed-branch world map graph', () => {
 it('places each destination above its starting point', () => {
  for (const [from, to] of WORLD_MAP_EDGES) {
   expect(worldNodeById(to).y).toBeLessThan(worldNodeById(from).y);
  }
 });
 it('defines a 6-node 3-act diamond fixed route with valid connections', () => {
  expect(WORLD_NODES.map(node => node.id)).toEqual([
   'forest_1',
   'swamp_2',
   'canyon_2',
   'ruins_3',
   'citadel_3',
   'caldera_3',
  ]);
  const f1 = worldNodeById('forest_1');
  expect(f1.act).toBe(1);
  expect(f1.duration).toBe(600);
  expect(branchNodesFor('forest_1').map(n => n.id)).toEqual(['swamp_2', 'canyon_2']);
  expect(branchNodesFor('swamp_2').map(n => n.id)).toEqual(['ruins_3', 'citadel_3']);
  expect(branchNodesFor('canyon_2').map(n => n.id)).toEqual(['citadel_3', 'caldera_3']);
  expect(branchNodesFor('citadel_3')).toEqual([]);
  expect(WORLD_MAP_EDGES).toEqual([
   ['forest_1', 'swamp_2'],
   ['forest_1', 'canyon_2'],
   ['swamp_2', 'ruins_3'],
   ['swamp_2', 'citadel_3'],
   ['canyon_2', 'citadel_3'],
   ['canyon_2', 'caldera_3'],
  ]);
 });

 it.each([
  ['swamp_2', 7.05, 4.8], ['canyon_2', 7.21, 4.88],
  ['ruins_3', 9.6, 7.4], ['citadel_3', 9.2, 7.2], ['caldera_3', 9.15, 7.175],
 ] as const)('caps the late enemy ramp at the %s finale', (id,hp,damage) => {
  const {act,duration} = worldNodeById(id);
  const last = actEnemyScale(act, duration, id);
  expect(last.hp).toBeCloseTo(hp);
  expect(last.damage).toBeCloseTo(damage);
  expect(actEnemyScale(act, duration + 180, id)).toEqual(last);
  expect(last.xp).toBeCloseTo((act === 2 ? 2.1 : 2.8) * 1.38);
 });

 it('keeps Act 1 scaling neutral and smoothly bridges Act 2 from late Act 1 into sharper scaling and Act 3', () => {
  expect(actEnemyScale(1, 0)).toEqual({ hp: 1, damage: 1, speed: 1, xp: 1, spawnInterval: 0.39 });
  expect(actEnemyScale(1, 599)).toEqual({ hp: 1, damage: 1, speed: 1, xp: 1, spawnInterval: 0.39 });

  const a2Start = actEnemyScale(2, 0);
  const a2BridgeEnd = actEnemyScale(2, 120);
  const a2End = actEnemyScale(2, 360);
  expect(a2Start.hp).toBeCloseTo(3.2, 2);
  expect(a2BridgeEnd.hp).toBeCloseTo(3.65, 2);
  expect(a2End.hp).toBeGreaterThan(5.6);
  expect(a2End.damage).toBeGreaterThan(a2BridgeEnd.damage);
  expect(a2End.hp - a2BridgeEnd.hp).toBeGreaterThan((a2BridgeEnd.hp - a2Start.hp) * 3);

  const a3Start = actEnemyScale(3, 0);
  const a3End = actEnemyScale(3, 360);
  expect(a3Start.hp).toBeGreaterThanOrEqual(a2End.hp * 0.92);
  expect(a3End.hp).toBeGreaterThan(8.2);
  expect(actMiddleBossSchedule('swamp_2').every(w => w.at < worldNodeById('swamp_2').duration)).toBe(true);
  expect(actMiddleBossSchedule('caldera_3').every(w => w.at < worldNodeById('caldera_3').duration)).toBe(true);
 });
});

describe('relics and small blessings', () => {
 it('always rolls 3 unique relics containing at least one sustain/supply relic and one combat relic', () => {
  expect(RELICS.length).toBeGreaterThanOrEqual(9);
  for (let i = 0; i < 20; i++) {
   const picked = rollRelics([], () => ((i * 37 + Math.random() * 10) % 1));
   expect(picked).toHaveLength(3);
   expect(new Set(picked.map(r => r.id)).size).toBe(3);
   expect(picked.some(r => r.category === 'recovery' || r.category === 'supply')).toBe(true);
   expect(picked.some(r => r.category === 'combat')).toBe(true);
  }
 });

 it('heals HP and refills timeStop/rerolls only via relics and applies stackable blessings without screen clutter', () => {
  const sim = new GameSimulation('warrior', parseSave(null));
  sim.state.player.hp = 40;
  sim.state.player.maxHp = 120;
  sim.state.timeStopCharges = 0;
  sim.state.rerolls = 1;

  applyRelic(sim.state, 'chronos_sand');
  expect(sim.state.player.hp).toBe(Math.min(120, 40 + Math.round(120 * 0.2)));
  expect(sim.state.timeStopCharges).toBe(1);
  expect(sim.state.rerolls).toBe(3);

  const beforeProjectiles = sim.state.projectiles.length;
  applyBlessing(sim.state, 'blessing:might');
  applyBlessing(sim.state, 'blessing:slayer');
  applyBlessing(sim.state, 'blessing:bulwark');
  expect(BLESSINGS).toHaveLength(5);
  expect(sim.state.blessings['blessing:might']).toBe(1);
  expect(sim.state.relicStats.damageBonus).toBeCloseTo(0.04, 4);
  expect(sim.state.relicStats.bossDamageBonus).toBeCloseTo(0.07, 4);
  expect(sim.state.relicStats.damageReduction).toBeCloseTo(0.03, 4);
  expect(sim.state.projectiles.length).toBe(beforeProjectiles);
 });
});

it.each(WORLD_NODES)('$id starts its final encounter on time and never expires', node => {
 const sim = new GameSimulation('mage', parseSave(null), () => .5);
 const s = sim.state;
 const duration = node.act === 1 ? 600 : 360;
 expect(node.duration).toBe(duration);
 Object.assign(s, { act: node.act, actNode: node.id, elapsed: duration - .075, actElapsed: duration - .075, nextBoss: Infinity });
 sim.update(.05);
 expect(s.finalSpawned).toBe(false);
 sim.update(.05);
 expect(s.finalSpawned).toBe(true);
 const boss = s.enemies.find(e => e.kind === 'warden')!;
 expect(boss.bossTitle).toBe(node.bossName);
 s.actElapsed = s.elapsed = duration + 200;
 sim.update(.05);
 expect(s.status).toBe('running');
 expect(s.enemies.filter(e => e.kind === 'warden')).toHaveLength(1);
 sim.damageEnemy(boss, 1e9);
 expect(s.status).toBe(node.act === 3 ? 'victory' : 'crossroad');
});
