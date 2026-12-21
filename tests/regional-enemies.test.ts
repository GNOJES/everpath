import { describe, expect, it } from 'vitest';
import { parseSave } from '../src/game/save';
import { GameSimulation } from '../src/game/simulation';
import { regionalArt } from '../src/game/regional-art';
import { WORLD_NODES, chooseActEnemyKind, chooseReinforcement } from '../src/game/world-map';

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
 it('covers the early, late and reinforcement roster with distinct designs', () => {
  const roles = new Set(['bat','goblin']);
  for (const t of [0,150,359]) for (let i=0;i<100;i++) roles.add(chooseActEnemyKind(node,t,()=>i/100));
  const roster = regionalArt[node === 'swamp_2' ? 'swamp' : 'canyon'];
  expect(new Set(Object.keys(roster))).toEqual(roles);
  expect(new Set(Object.values(roster).map(model => model.name)).size).toBe(node === 'swamp_2' ? 5 : 4);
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

describe('Act 2 regional pressure', () => {
 function field(node: 'swamp_2'|'canyon_2') {
  const sim = new GameSimulation('warrior', parseSave(null), () => .65);
  Object.assign(sim.state, {act:2, actNode:node, enemies:[]});
  Object.assign(sim, {spawnTimer:999, attackTimer:999});
  const tick = (steps:number) => { for(let i=0;i<steps;i++) sim.update(.05); };
  return { sim, s:sim.state, p:sim.state.player, tick };
 }
 it('keeps heavy units at 20% and only rolls shamans in the swamp', () => {
  for (const node of ['swamp_2','canyon_2'] as const) {
   const counts:Record<string,number> = {};
   for (let i=0;i<100;i++) {
    const kind = chooseActEnemyKind(node, 359, ()=>(i+.5)/100);
    counts[kind]=(counts[kind]??0)+1;
   }
   expect(counts).toEqual(node==='swamp_2' ? {bat:35,goblin:30,brute:20,skeleton:10,shaman:5}
    : {goblin:40,bat:30,brute:20,skeleton:10});
  }
 });
 it('uses regional reinforcements and substitutes mushrooms during the caster cooldown', () => {
  expect([0,.59,.6,.99].map(r=>chooseReinforcement('swamp_2',r))).toEqual(['bat','bat','goblin','goblin']);
  expect([0,.64,.65,.99].map(r=>chooseReinforcement('canyon_2',r))).toEqual(['goblin','goblin','skeleton','skeleton']);
  const sim = new GameSimulation('warrior',parseSave(null),()=>.99);
  const s = sim.state;
  Object.assign(s,{act:2,actNode:'swamp_2'});
  for (const [t,kind] of [[1,'shaman'],[8,'goblin'],[15,'shaman']] as const) {
   Object.assign(sim,{spawnTimer:0});
   s.actElapsed=t;
   s.enemies=[];
   sim.update(.05);
   expect(s.enemies.map(e=>e.kind)).toEqual([kind]);
  }
 });
 it('spits one slow glob, frozen by the watch, instead of arrows', () => {
  const {sim,s,p,tick}=field('swamp_2');
  sim.spawnEnemy('skeleton',p.x,p.y-208)!.timer=0;
  tick(1);
  const shot=s.projectiles[0];
  expect(shot).toMatchObject({sprite:'venom',kind:'enemy',radius:9,vy:98});
  const y=shot.y;
  s.timeStopRemaining=.3;
  tick(5);
  expect(shot.y).toBe(y);
  tick(20);
  expect(shot.y).toBeGreaterThan(y);
  expect(s.projectiles).toHaveLength(1);
 });
 it('warns without damage, persists after a dodge, and hits only once on re-entry', () => {
  const {sim,s,p,tick}=field('swamp_2');
  sim.spawnEnemy('shaman',p.x,p.y-180)!.timer=0;
  tick(25);
  expect(p.hp).toBe(p.maxHp);
  expect(s.hazards[0]).toMatchObject({kind:'poison',fired:false});
  p.x+=100;
  tick(5);
  expect(s.hazards[0].fired).toBe(true);
  expect(p.hp).toBe(p.maxHp);
  p.x-=100;
  tick(1);
  const hp=p.hp;
  expect(hp).toBeLessThan(p.maxHp);
  tick(46);
  expect(p.hp).toBe(hp);
  expect(s.hazards).toHaveLength(0);
 });
 it('locks scorpion direction, allows a sidestep and keeps the worm from overlapping', () => {
  for (const dodge of [false,true]) {
   const {sim,p,tick}=field('canyon_2');
   const scorpion=sim.spawnEnemy('goblin',p.x,p.y-145)!;
   const worm=sim.spawnEnemy('bat',p.x-60,p.y-190)!;
   scorpion.timer=worm.timer=0;
   tick(1);
   expect(scorpion.regionalMove).toMatchObject({kind:'rush',windup:.72,travel:.34});
   if (dodge) p.x+=108;
   tick(13);
   expect(p.hp).toBe(p.maxHp);
   tick(8);
   expect(scorpion.regionalMove).toBeUndefined();
   expect(worm.regionalMove).toBeUndefined();
   expect(p.hp<p.maxHp).toBe(!dodge);
  }
 });
 it('flanks, then closes on the hero without shooting', () => {
  const {sim,s,p,tick}=field('canyon_2');
  const assassin=sim.spawnEnemy('skeleton',p.x-25,p.y-240)!;
  tick(8);
  expect(assassin.x).toBeLessThan(p.x-25);
  const x=assassin.x;
  assassin.timer=0;
  tick(10);
  expect(assassin.x).toBeGreaterThan(x);
  expect(s.projectiles).toHaveLength(0);
 });
});

describe('Act 3 regional attacks',()=>{
 function field(node:'ruins_3'|'citadel_3'|'caldera_3') {
  const sim=new GameSimulation('warrior',parseSave(null),()=>.6);
  Object.assign(sim,{spawnTimer:999,attackTimer:999});
  const s=sim.state,p=s.player;
  Object.assign(s,{act:3,actNode:node,enemies:[]});
  return {sim,s,p};
 }
 it('only fires the announced moon fan, even when several archers can shoot',()=>{
  const {sim,s,p}=field('ruins_3');
  for(const dx of [0,50,-50]) sim.spawnEnemy('skeleton',p.x+dx,p.y-180)!.timer=0;
  for(let i=0;i<18;i++) sim.update(.05);
  expect(s.projectiles).toHaveLength(0);
  sim.update(.05);
  expect(s.projectiles).toHaveLength(3);
 });
 it('marks two spore pools with a safe gap as the stalker curls around the hero',()=>{
  const {sim,s,p}=field('citadel_3');
  sim.spawnEnemy('shaman',p.x,p.y-200)!.timer=0;
  const enemy=sim.spawnEnemy('skeleton',p.x,p.y-205)!;
  enemy.timer=0;
  sim.update(.05);
  expect(s.hazards).toHaveLength(2);
  expect(s.hazards.every(h=>h.kind==='poison' && Math.abs(h.x-p.x)>h.radius)).toBe(true);
  expect(enemy.x).not.toBe(p.x);
  expect(s.projectiles).toHaveLength(0);
 });
 it('warns of a fixed local blast and three staggered eruptions, then permits a sidestep',()=>{
  const {sim,s,p}=field('caldera_3');
  sim.spawnEnemy('shaman',p.x,p.y-190)!.timer=0;
  sim.spawnEnemy('skeleton',p.x,p.y-80)!.timer=0;
  sim.update(.05);
  expect(s.hazards.map(h=>h.windup)).toEqual([1.08,1.32,1.56,1.1]);
  expect(s.hazards.every(h=>h.impactSound==='emberBurst')).toBe(true);
  p.x+=145;
  for(let i=0;i<34;i++) sim.update(.05);
  expect(s.projectiles).toHaveLength(0);
  expect(p.hp).toBe(p.maxHp);
 });
});
