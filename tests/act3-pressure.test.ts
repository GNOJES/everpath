import { describe, expect, it } from 'vitest';
import { GameSimulation } from '../src/game/simulation';
import { parseSave } from '../src/game/save';
import { advanceBossCast, planBossCast } from '../src/game/regional-bosses';

function field(node: 'ruins_3'|'citadel_3'|'caldera_3', t: number) {
 const sim = new GameSimulation('warrior',parseSave(null),()=>.5);
 const s = sim.state;
 Object.assign(s,{act:3,actNode:node,actElapsed:t,nextBoss:Infinity,finalSpawned:t>=360});
 Object.assign(s.player,{x:216,y:490,invincible:60});
 Object.assign(sim,{attackTimer:999,spawnTimer:999});
 const step = (frames:number) => { for (let i=0;i<frames;i++) sim.update(.05); };
 return {sim,s,step};
}

describe('scheduled Act 3 assaults',()=>{
 it('staggers the two hounds even if both spawn on the same frame',()=>{
  const {sim,s,step}=field('caldera_3',284.98);
  Object.assign(sim,{random:()=>.25,spawnTimer:0});
  step(1);
  Object.assign(sim,{spawnTimer:999});
  const [a,b]=s.enemies;
  for(let i=0;i<60 && !a.regionalMove;i++) step(1);
  expect(b.regionalMove!.windup-a.regionalMove!.windup).toBeCloseTo(.4);
 });
 it.each([
  ['ruins_3','volley','skeleton','skeleton'],
  ['citadel_3','roots','brute','skeleton'],
  ['caldera_3','rush','goblin','goblin'],
 ] as const)('uses normal slots and locks the first %s tell', (node,move,left,right)=>{
  for (const [at,count] of [[285,2],[320,4]]) {
   const {sim,s,step}=field(node,at-.02);
   s.timeStopRemaining=.5;
   step(5);
   expect(s.actElapsed).toBeCloseTo(at-.02);
   s.timeStopRemaining=0;
   step(1);
   expect(s.spawned).toBe(0);
   for (let slot=0;slot<count;slot++) {
    Object.assign(sim,{spawnTimer:0});
    step(1);
   }
   expect(s.spawned).toBe(count);
   const [a,b]=s.enemies;
   expect([a.kind,b.kind]).toEqual([left,right]);
   expect(a.entryTarget?.x).toBe(48);
   expect(b.entryTarget?.x).toBe(384);
   for(let i=0;i<60 && !a.regionalMove;i++) step(1);
   expect(a.regionalMove?.kind).toBe(move);
   const aim={...a.regionalMove!.target};
   s.player.x=85;
   step(2);
   expect(a.regionalMove?.target).toEqual(aim);
   if(move==='rush'){
    step(28);
    expect(s.hazards.some(h=>h.x===aim.x && h.y===aim.y && !h.fired)).toBe(true);
   }
  }
 });
});

describe('reinforcement pairs',()=>{
 it.each([[374,0,1],[375,0,2],[375,1,2],[375,2,1],[375,3,0]])('at %is with %i surviving adds spawns %i', (at,alive,expected)=>{
  const {sim,s,step}=field('ruins_3',at);
  sim.spawnEnemy('warden',216,170);
  for(let i=0;i<alive;i++) sim.spawnEnemy('bat',72,130)!.reinforcement=true;
  Object.assign(sim,{spawnTimer:0});
  step(1);
  expect(s.enemies.filter(e=>e.reinforcement)).toHaveLength(alive+expected);
 });
});

describe('finale pressure',()=>{
 it('does not replace a cast in progress at 15 seconds',()=>{
  const {sim,step}=field('ruins_3',374.8);
  const e=sim.spawnEnemy('warden',216,170)!;
  e.timer=0;
  step(12);
  expect(e.bossCast?.pressure).toBeUndefined();
  for(let i=0;i<150 && !e.bossCast?.pressure;i++) step(1);
  expect(e.bossCast?.pressure).toBe(true);
 });
 it('shifts the mirrors, then locks the crossing at the second cue',()=>{
  const {sim,s}=field('ruins_3',376);
  const e=sim.spawnEnemy('warden',216,170)!;
  e.hp=e.maxHp/2;
  e.wardenAttack=2;
  const cast=e.bossCast=planBossCast('nyx',e,s.player,true);
  e.wardenAttack=5;
  expect(planBossCast('nyx',e,s.player,true).zones[0].x).not.toBe(cast.zones[0].x);
  expect(cast.zones).toHaveLength(7);
  s.player.y=360;
  for(let j=0;j<22;j++) advanceBossCast(e,s.player,.05,()=>{},()=>{});
  expect(cast.zones.slice(7)).toHaveLength(2);
  for(const line of cast.zones.slice(7)){
   expect(line.at-line.cueStart!).toBeGreaterThan(1);
   expect((line.y+line.end!.y)/2).toBeCloseTo(360);
  }
 });
 it('raises two stationary, destructible pillars once and freezes their tells',()=>{
  const {sim,s,step}=field('citadel_3',376);
  const e=sim.spawnEnemy('warden',216,170)!;
  e.timer=0;
  step(1);
  const pillars=s.enemies.filter(x=>x.rootPillar);
  expect(pillars).toHaveLength(2);
  expect(e.bossCast?.zones[0].duration).toBe(3);
  const a=pillars[0], x=a.x;
  sim.damageEnemy(a,10,100);
  expect(a.x).toBe(x);
  step(32);
  const t=a.regionalMove!.elapsed;
  s.timeStopRemaining=1;
  step(5);
  expect(a.regionalMove!.elapsed).toBe(t);
  s.timeStopRemaining=0;
  s.xpNext=10000;
  sim.damageEnemy(a,a.maxHp);
  step(170);
  expect(e.wardenAttack).toBeGreaterThan(1);
  expect(s.enemies.filter(x=>x.rootPillar)).toHaveLength(1);
 });
 it('announces only one return dash after a low HP charge',()=>{
  const {sim,s,step}=field('caldera_3',376);
  const e=sim.spawnEnemy('warden',216,170)!;
  e.hp=e.maxHp*.45;
  e.timer=0;
  step(1);
  const cast=e.bossCast!;
  expect(cast.repeatRush).toBe(true);
  s.player.x=60;
  for(let i=0;i<100 && e.bossCast===cast;i++) step(1);
  expect(e.bossCast?.motion?.end.x).toBeLessThan(100);
  expect(e.bossCast?.motion?.start).toBeGreaterThan(.9);
  expect(e.bossCast?.repeatRush).toBeUndefined();
  step(80);
  expect(e.bossCast).toBeUndefined();
 });
 it('retargets the explosion only once the first blast lands',()=>{
  const {sim,s,step}=field('caldera_3',376);
  const e=sim.spawnEnemy('warden',216,170)!;
  e.wardenAttack=1;
  e.timer=0;
  step(35);
  s.player.x=98;
  step(9);
  const echo=e.bossCast!.zones.at(-1)!;
  expect(echo.x).toBe(98);
  expect(echo.at-echo.cueStart!).toBeCloseTo(1.16);
 });
});
