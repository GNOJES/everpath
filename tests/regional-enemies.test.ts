import { describe, expect, it } from 'vitest';
import { parseSave } from '../src/game/save';
import { GameSimulation } from '../src/game/simulation';
import { regionalArt } from '../src/game/regional-art';
import { WORLD_NODES, chooseActEnemyKind } from '../src/game/world-map';

describe.each(['swamp_2','canyon_2'] as const)('%s regional pursuer', node => {
 function setup() {
  const sim = new GameSimulation('warrior', parseSave(null), () => .6);
  const s = sim.state;
  Object.assign(s, { act: 2, actNode: node });
  const e = sim.spawnEnemy('bat', s.player.x, s.player.y - 190)!;
  e.timer = 0;
  e.hp = e.maxHp = 1000;
  sim.update(.05);
  return { sim, s, e };
 }
 it('locks a visible target, pauses during time stop and misses a sidestep', () => {
  const { sim, s, e } = setup();
  const initialY = e.y;
  expect(e.regionalMove?.kind).toBe(node === 'swamp_2' ? 'leap' : 'burrow');
  const target = e.regionalMove!.target;
  s.timeStopRemaining = .2;
  for (let i=0;i<4;i++) sim.update(.05);
  expect(e.regionalMove?.elapsed).toBeCloseTo(.05);
  s.player.x += 90;
  sim.update(.05);
  expect(e.y).toBe(initialY);
  for (let i=0;i<30 && e.regionalMove;i++) sim.update(.05);
  expect(e.regionalMove).toBeUndefined();
  expect(Math.abs(e.x-target.x)).toBeLessThan(6);
  expect(Math.abs(e.y-target.y)).toBeLessThan(6);
  expect(s.player.hp).toBe(s.player.maxHp);
 });
 it('keeps a second pursuer from telegraphing over the first', () => {
  const { sim, s, e } = setup();
  const other = sim.spawnEnemy('bat', s.player.x + 40, s.player.y - 190)!;
  other.timer = 0;
  sim.update(.05);
  expect(e.regionalMove).toBeDefined();
  expect(other.regionalMove).toBeUndefined();
 });
 it('contacts a stationary player only after the full tell and travel', () => {
  const { sim, s, e } = setup();
  for (let i=0;i<30 && e.regionalMove;i++) {
   expect(s.player.hp).toBe(s.player.maxHp);
   sim.update(.05);
  }
  expect(e.regionalMove).toBeUndefined();
  expect(s.player.hp).toBeLessThan(s.player.maxHp);
 });
 it('covers the early, late and reinforcement roster with five designs', () => {
  const roles = new Set(['bat','goblin']);
  for (const t of [0,150,359]) for (let i=0;i<100;i++) roles.add(chooseActEnemyKind(node,t,()=>i/100));
  const roster = regionalArt[node === 'swamp_2' ? 'swamp' : 'canyon'];
  expect(new Set(Object.keys(roster))).toEqual(roles);
  expect(new Set(Object.values(roster).map(model => model.name)).size).toBe(5);
 });
});

it.each(WORLD_NODES.filter(n=>n.act !== 2))('$id does not replace regular bat movement', node => {
 const sim = new GameSimulation('warrior',parseSave(null));
 Object.assign(sim.state, { act: node.act, actNode: node.id });
 const bat = sim.spawnEnemy('bat', 216, 325)!;
 bat.timer = 0;
 sim.update(.05);
 expect(bat.regionalMove).toBeUndefined();
 expect(bat.y).toBeGreaterThan(325);
});

describe.each([
 ['ruins_3', 'skeleton', 'volley', 240],
 ['citadel_3', 'brute', 'roots', 98],
 ['caldera_3', 'goblin', 'rush', 200],
] as const)('%s special', (node, role, action, gap) => {
 function encounter() {
  const sim = new GameSimulation('warrior', parseSave(null), () => .6);
  const s = sim.state;
  Object.assign(s,{act:3,actNode:node});
  const enemy = sim.spawnEnemy(role,s.player.x,s.player.y-gap)!;
  enemy.timer = 0;
  enemy.hp = enemy.maxHp = 3000;
  sim.update(.05);
  return {sim, s, enemy};
 }
 it('locks a warning, freezes with the watch and shares the regional cooldown', () => {
  const {sim, s, enemy} = encounter();
  expect(enemy.regionalMove?.kind).toBe(action);
  const target = {...enemy.regionalMove!.target};
  const other = sim.spawnEnemy(role,s.player.x+15,s.player.y-gap)!;
  other.timer = 0;
  sim.update(.05);
  expect(other.regionalMove).toBeUndefined();
  s.timeStopRemaining = .5;
  for (let i=0;i<10;i++) sim.update(.05,{x:1,y:0});
  expect(enemy.regionalMove?.elapsed).toBeCloseTo(.1);
  expect(enemy.regionalMove?.target).toEqual(target);
  expect(s.player.hp).toEqual(s.player.maxHp);
 });
 it('resolves after the warning and permits a sidestep or the safe center', () => {
  for (const stay of [false,true]) {
   const {sim, s, enemy} = encounter();
   if (!stay) {
    if (action === 'roots') s.player.y = enemy.y + 41;
    else s.player.x += 130;
   }
   for (let i=0;i<32 && enemy.regionalMove;i++) sim.update(.05);
   expect(enemy.regionalMove).toBeUndefined();
   if (action === 'volley') {
    const arrows = s.projectiles.filter(e=>e.kind==='enemy');
    expect(arrows).toHaveLength(3);
    expect(arrows[0].vx).toBeGreaterThan(0);
    expect(arrows[1].vx).toBeCloseTo(0);
    expect(arrows[2].vx).toBeLessThan(0);
   } else {
    expect(s.player.hp < s.player.maxHp).toBe(stay);
   }
  }
 });
 it('uses local designs for waves and reinforcements', () => {
  const theme = node === 'ruins_3' ? 'ruins' : node === 'citadel_3' ? 'citadel' : 'caldera';
  const roles = new Set(['bat','goblin']);
  for (let i=0;i<100;i++) roles.add(chooseActEnemyKind(node,250,()=>i/100));
  expect(new Set(Object.keys(regionalArt[theme]))).toEqual(roles);
 });
});
