import { describe, expect, it } from 'vitest';
import { advanceBossCast, bossClearance, bossTiles, planBossCast, regionalBoss } from '../src/game/regional-bosses';
import { WORLD_NODES, actMiddleBossSchedule } from '../src/game/world-map';
import { GameSimulation } from '../src/game/simulation';
import { parseSave } from '../src/game/save';
import type { Enemy, Vec } from '../src/game/types';

const regions=WORLD_NODES.slice(1);
it('keeps a distinct pair and a unique finale per route while retaining the encounter times',()=>{
 const roster=new Set<string>();
 for (const node of regions) {
  const waves=actMiddleBossSchedule(node.id);
  expect(waves.map(w=>w.at)).toEqual([150,node.act===2 ? 270 : 290]);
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
   for(const zone of cast.zones) {
    expect(zone.at).toBeGreaterThanOrEqual(.9);
    const active=cast.zones.filter(z=>z.at<=zone.at && z.at+z.duration>=zone.at);
    const exits=[20,40,60,80,100].flatMap(r=>Array.from({length:16},(_,i)=>({
     x:p.x+Math.cos(i*Math.PI/8)*r, y:p.y+Math.sin(i*Math.PI/8)*r,
    })));
    expect([p,...exits].some(q=>q.x>=22 && q.x<=410 && q.y>=38 && q.y<=746 && active.every(z=>bossClearance(z,q)>0)),JSON.stringify({style,p,turn,at:zone.at})).toBe(true);
   }
  }
 }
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
