import { describe, expect, it } from 'vitest';
import { advanceBossCast, bossClearance, bossTiles, finaleMovement, planBossCast, regionalBoss } from '../src/game/regional-bosses';
import { WORLD_NODES, actMiddleBossSchedule } from '../src/game/world-map';
import { GameSimulation } from '../src/game/simulation';
import { parseSave } from '../src/game/save';
import type { Enemy, Vec } from '../src/game/types';

const regions=WORLD_NODES.slice(1);
it('keeps a distinct pair and a unique finale per route at two and four minutes',()=>{
 const roster=new Set<string>();
 for (const node of regions) {
  const waves=actMiddleBossSchedule(node.id);
  expect(waves.map(w=>w.at)).toEqual([120,240]);
  expect(waves.map(w=>w.enemies.length)).toEqual(node.act===2 ? [1,2] : [2,2]);
  const styles=new Set(waves.flatMap(w=>w.enemies.map(e=>e.style)));
  expect(styles.size).toBe(2);
  for (const style of [...styles,node.bossStyle]) {
   expect(regionalBoss(style)).toBe(true);
   expect(roster.has(style)).toBe(false);
   roster.add(style);
  }
 }
 expect(roster.size).toBe(15);
 expect(new Set(Object.values(bossTiles)).size).toBe(15);
 expect(regionalBoss(WORLD_NODES[0].bossStyle)).toBe(false);
});

describe.each(regions)('$id combat',node=>{
 it('spawns each wave exactly once on the two-minute clock with the regional stats',()=>{
  const sim=new GameSimulation('archer',parseSave(null),()=>.5);
  const s=sim.state;
  Object.assign(s,{act:node.act,actNode:node.id,nextBoss:120,elapsed:900});
  for(const wave of actMiddleBossSchedule(node.id)) {
   s.actElapsed=wave.at-.06;
   sim.update(.05);
   expect(s.enemies.some(e=>e.middleWave===wave.at)).toBe(false);
   sim.update(.05);
   sim.update(.05);
   const spawned=s.enemies.filter(e=>e.middleWave===wave.at);
   expect(spawned.map(e=>[e.bossStyle,e.hp,e.damage])).toEqual(wave.enemies.map(e=>[e.style,e.hp,e.damage]));
  }
  expect(s.nextBoss).toBe(Infinity);
 });
 const wave=actMiddleBossSchedule(node.id)[1];
 for (const spec of [...wave.enemies,{kind:'warden' as const, style:node.bossStyle}]) {
  it(spec.style + ' locks its aim, stops with the watch, then recovers and attacks again',()=>{
   const sim=new GameSimulation('warrior',parseSave(null),()=>.5);
   const s=sim.state;
   Object.assign(s,{act:node.act,actNode:node.id,nextBoss:Infinity});
   const e=sim.spawnEnemy(spec.kind,216,305)!;
   Object.assign(e,{bossStyle:spec.style,timer:0,hp:1e6,maxHp:1e6});
   sim.update(.05);
   expect(e.bossCast?.style).toBe(spec.style);
   const locked=JSON.stringify(e.bossCast);
   s.player.x=50;
   s.timeStopRemaining=.25;
   for(let i=0;i<5;i++) sim.update(.05);
   expect(JSON.stringify(e.bossCast)).toBe(locked);
   for(let i=0;i<82 && e.bossCast;i++) sim.update(.05);
   expect(e.bossCast).toBeUndefined();
   expect(e.phase).toBe('recover');
   for(let i=0;i<77 && !e.bossCast;i++) sim.update(.05);
   expect(e.bossCast).toBeDefined();
   expect(e.wardenAttack).toBe(2);
  });
 }
});

function encounter(style:keyof typeof bossTiles,turn=0) {
 const sim=new GameSimulation('warrior',parseSave(null));
 const e=sim.spawnEnemy('warden',216,200)!;
 e.wardenAttack=turn;
 e.bossCast=planBossCast(style,e,{x:216,y:500});
 return e;
}
function hits(e:Enemy,point:Vec) {
 const events:number[]=[];
 for(let i=0;i<90;i++) {
  if(advanceBossCast(e,point,.05,()=>{},z=>events.push(z.at))) break;
 }
 return events;
}
it('checks the moving attacker only during a charge and leaves a separate fire trail',()=>{
 expect(hits(encounter('gator'),{x:216,y:400})).toEqual([1.08]);
 expect(hits(encounter('gator'),{x:290,y:400})).toEqual([]);
 expect(hits(encounter('ignis'),{x:216,y:400})).toEqual([.97,1.65]);
});
it('does not hit in midair and only hits once inside the lingering pool',()=>{
 expect(hits(encounter('malak'),{x:216,y:330})).toEqual([]);
 expect(hits(encounter('malak'),{x:216,y:500})).toEqual([1.25]);
});
it('uses the safe hole of the ring and finite ends of a reflected beam',()=>{
 const [disk,ring]=encounter('heart').bossCast!.zones;
 expect(bossClearance(disk,disk)).toBeLessThan(0);
 expect(bossClearance(ring,disk)).toBeGreaterThan(0);
 expect(bossClearance(ring,{x:320,y:500})).toBeLessThan(0);
 const [first,next]=encounter('nyx').bossCast!.zones;
 expect(first.end).toMatchObject({x:next.x,y:next.y});
 expect(bossClearance(first,{x:216,y:500})).toBeGreaterThan(0);
 expect(bossClearance(next,{x:216,y:500})).toBeLessThan(0);
});
it('marks reachable exits on each pulse including at screen edges and half HP',()=>{
 for(const style of Object.keys(bossTiles) as (keyof typeof bossTiles)[]) {
  for(const p of [{x:22,y:38},{x:410,y:746},{x:216,y:515}]) for(let turn=0;turn<3;turn++) {
   const e=encounter(style,turn);
   e.hp=e.maxHp/2;
   const cast=planBossCast(style,e,p);
   e.bossCast=cast;
   for(let i=0;i<60 && cast.followUp;i++) advanceBossCast(e,p,.05,()=>{},()=>{});
   expect(cast.followUp).toBeUndefined();
   for(const zone of cast.zones) {
    expect(zone.at-(zone.cueStart??0)).toBeGreaterThanOrEqual(.9-1e-8);
    const active=cast.zones.filter(z=>z.at<=zone.at && z.at+z.duration>=zone.at);
    const exits=[20,40,60,80,100].flatMap(r=>Array.from({length:16},(_,i)=>({
     x:p.x+Math.cos(i*Math.PI/8)*r, y:p.y+Math.sin(i*Math.PI/8)*r,
    })));
    expect([p,...exits].some(q=>q.x>=22 && q.x<=410 && q.y>=38 && q.y<=746 && active.every(z=>bossClearance(z,q)>0)),JSON.stringify({style,p,turn,at:zone.at})).toBe(true);
   }
  }
 }
});

it.each([['nyx',0,'mirror'],['heart',0,'root'],['ignis',0,'fault'],['ignis',1,'impact']] as const)(
 '%s turn %i locks a separate %s volley at its own cue', (style,turn,effect)=>{
  const e=encounter(style,turn);
  e.hp=e.maxHp/2;
  const cast=e.bossCast=planBossCast(style,e,{x:216,y:500});
  const next={x:128,y:398};
  const first=cast.followUp!.at;
  while(cast.elapsed+.05<first) advanceBossCast(e,{x:216,y:500},.05,()=>{},()=>{});
  expect(cast.zones.some(z=>z.effect)).toBe(false);
  advanceBossCast(e,next,.05,()=>{},()=>{});
  const volley=cast.zones.filter(z=>z.effect===effect);
  expect(volley.length).toBeGreaterThan(0);
  expect(volley.every(z=>z.at-z.cueStart!>=.9)).toBe(true);
  if(effect==='fault') {
   expect(volley.some(z=>z.x<e.x)).toBe(true);
   expect(volley.some(z=>z.x>e.x)).toBe(true);
   expect(volley[1].at).toBeGreaterThan(volley[0].at);
  } else expect(volley.every(z=>bossClearance(z,next)<0)).toBe(true);
  const locked=JSON.stringify(volley);
  for(let i=0;i<12;i++) advanceBossCast(e,{x:365,y:600},.05,()=>{},()=>{});
  expect(JSON.stringify(volley)).toBe(locked);
 });

it('only accelerates sparse Act 3 reinforcements after ten seconds and respects the cap',()=>{
 function count(act:number,seconds:number,ordinary=0,middle=false,reinforcements=false) {
  const sim=new GameSimulation('archer',parseSave(null),()=>.5);
  const s=sim.state;
  Object.assign(s,{act,actNode:act===3?'ruins_3':'swamp_2',actElapsed:seconds,finalSpawned:true});
  Object.assign(sim,{attackTimer:100,spawnTimer:1.53});
  sim.spawnEnemy('warden',216,170);
  if (middle) sim.spawnEnemy('boss',90,160);
  for(let i=0;i<ordinary;i++) sim.spawnEnemy('bat',60,140)!.reinforcement=reinforcements;
  const before=s.spawned;
  sim.update(.05);
  const early=s.spawned-before;
  for(let i=0;i<31;i++) sim.update(.05);
  return [early,s.spawned-before];
 }
 expect(count(3,370,2)).toEqual([1,1]);
 expect(count(3,367)).toEqual([0,1]);
 expect(count(3,370,3)).toEqual([0,1]);
 expect(count(3,370,3,false,true)).toEqual([0,0]);
 expect(count(3,370,0,true)).toEqual([0,1]);
 expect(count(2,370)).toEqual([0,1]);
});

it('gravity interrupts a regional middle boss without cancelling the final boss pattern',()=>{
 const sim=new GameSimulation('mage',parseSave(null),()=>.5);
 const s=sim.state;
 Object.assign(s,{act:3,actNode:'caldera_3',nextBoss:Infinity});
 const middle=sim.spawnEnemy('boss',216,270)!;
 Object.assign(middle,{bossStyle:'hound',timer:0});
 const final=sim.spawnEnemy('warden',235,275)!;
 final.timer=0;
 sim.update(.05);
 expect(middle.bossCast?.style).toBe('hound');
 expect(final.bossCast?.style).toBe('ignis');
 s.skills.gravity=4;
 sim.update(.05);
 expect(middle.gravityPull).toBeDefined();
 expect(middle.bossCast).toBeUndefined();
 expect(final.bossCast?.style).toBe('ignis');
});

it('resolves the locked web through the actual combat damage path, even at full evasion rank',()=>{
 const sim=new GameSimulation('warrior',parseSave(null),()=>.01);
 const s=sim.state;
 Object.assign(s,{act:2,actNode:'swamp_2',nextBoss:Infinity});
 s.passives.speed=3;
 const spider=sim.spawnEnemy('boss',216,255)!;
 Object.assign(spider,{bossStyle:'spider',timer:0});
 const initial=s.player.hp;
 for(let i=0;i<21;i++) sim.update(.05);
 expect(s.player.hp).toBe(initial);
 sim.update(.05);
 expect(s.player.hp).toBeCloseTo(initial-spider.damage);
 for(let i=0;i<24;i++) sim.update(.05);
 expect(s.player.hp).toBeCloseTo(initial-spider.damage);
});

it('anchors the heart, kites with Nyx, patrols with Krag, sidesteps at close range with Malak and hunts with Ignis',()=>{
 const e=encounter('heart'), p={x:150,y:200};
 expect(finaleMovement('heart',e,p).scale).toBe(0);
 expect(finaleMovement('nyx',e,p).dir.x).toBeGreaterThan(0);
 expect(finaleMovement('nyx',e,{x:300,y:200}).dir.x).toBeLessThan(0);
 expect(finaleMovement('krag',e,p).dir.x).toBeLessThan(0);
 e.wardenAttack=1;
 expect(finaleMovement('krag',e,p).dir.x).toBeGreaterThan(0);
 expect(finaleMovement('malak',e,p).dir.x).toBeGreaterThan(0);
 expect(finaleMovement('malak',e,{x:216,y:395}).scale).toBe(0);
 const chase=finaleMovement('ignis',e,{x:216,y:500});
 expect(chase.dir.y).toBe(1);
 e.hp=e.maxHp/2;
 expect(finaleMovement('ignis',e,{x:216,y:500}).scale).toBeGreaterThan(chase.scale);
});

describe.each(regions)('$id marked strikes',node=>{
 function duel(maxHp:number) {
  const sim=new GameSimulation('warrior',parseSave(null),()=>.5);
  Object.assign(sim,{spawnTimer:999,attackTimer:999});
  const s=sim.state;
  Object.assign(s,{act:node.act,actNode:node.id,nextBoss:Infinity});
  const e=sim.spawnEnemy('warden',216,175)!;
  Object.assign(e,{entryTarget:undefined,timer:2,phase:'chase'});
  Object.assign(s.player,{x:216,y:500,hp:maxHp,maxHp});
  return {sim,e,p:s.player};
 }
 it('caps low-health risks, separates overlapping hits and allows the next telegraphed hit',()=>{
  const {sim,e,p}=duel(200);
  if(!regionalBoss(e.bossStyle)) throw Error(node.id);
  const cast=e.bossCast=planBossCast(e.bossStyle,e,p);
  delete cast.motion;
  delete cast.followUp;
  cast.zones=[1,1.6,2.05].map(at=>({kind:'regionalBoss',x:216,y:500,radius:40,inner:0,at,duration:.1}));
  for(let i=0;i<19;i++) sim.update(.05);
  expect(p.hp).toBe(200);
  for(let i=0;i<19;i++) sim.update(.05);
  expect(p.hp).toBe(104);
  for(let i=0;i<5;i++) sim.update(.05);
  expect(p.hp).toBe(8);
 });
 it('boosts a marked attack without boosting contact',()=>{
  const {sim,e,p}=duel(1000);
  Object.assign(p,{x:e.x,y:e.y});
  sim.update(.05);
  expect(p.hp).toBeCloseTo(1000-e.damage);
  Object.assign(p,{x:216,y:500,invincible:0});
  Object.assign(e,{timer:0,wardenAttack:0});
  for(let i=0;i<35;i++) sim.update(.05);
  expect(p.hp).toBeCloseTo(1000-e.damage*6.5);
 });
});
