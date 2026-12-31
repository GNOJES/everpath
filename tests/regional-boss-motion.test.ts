import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { bossFrameSize, RegionalBossMotion } from '../src/game/regional-boss-motion';
import { bossTiles, planBossCast, type RegionalBoss } from '../src/game/regional-bosses';
import { GameSimulation } from '../src/game/simulation';
import { parseSave } from '../src/game/save';

function setup(style:RegionalBoss,turn=0) {
 const sim=new GameSimulation('warrior',parseSave(null),()=>.5);
 const e=sim.spawnEnemy('warden',216,210)!;
 Object.assign(e,{seed:0,bossStyle:style,wardenAttack:turn});
 const motion=new RegionalBossMotion();
 const sample=(clock:number,reduced=false)=>motion.sample(e,style,300,clock,reduced);
 return {e,sample,cast:()=>e.bossCast=planBossCast(style,e,{x:310,y:480})};
}

it.each(Object.keys(bossTiles) as RegionalBoss[])('%s has an atlas, grounded stride or hover, windup, release and rest',style=>{
 const bytes=readFileSync('src/game/assets/regional-bosses/motion/'+bossTiles[style]+'.png');
 expect([bytes.readUInt32BE(16),bytes.readUInt32BE(20)]).toEqual([24*bossFrameSize,bossFrameSize]);
 const {e,sample,cast}=setup(style);
 expect(sample(0).frame).toBe(0);
 const frames=new Set<number>();
 for(let i=1;i<=25;i++){
  e.y+=2;
  const pose=sample(i/20);
  expect(sample(i/20)).toEqual(pose); // Frozen enemy clock
  frames.add(pose.frame);
  if(style!=='heart'&&style!=='specter') expect(pose.lift).toBe(0);
 }
 expect(frames.size).toBeGreaterThan(6);
 expect(sample(2).frame).toBeLessThan(4);
 const active=cast();
 const at=active.motion?.start??active.zones[0].at;
 active.elapsed=at-.05;
 expect(sample(3).frame).toBe(19);
 active.elapsed=at;
 const original=JSON.stringify(e);
 expect(sample(3.05).frame).toBe(20);
 expect(sample(3.05,true)).toMatchObject({frame:0,lift:0});
 expect(JSON.stringify(e)).toBe(original);
});

it('keeps a landing, running charge and actual leap distinct',()=>{
 for(const style of ['malak','krag','hound','gator','ignis'] as const) {
  const {sample,cast}=setup(style);
  const active=cast(), m=active.motion!;
  active.elapsed=m.start+.5*m.duration;
  const pose=sample(1);
  if(style==='malak'||style==='krag') expect(pose.lift).toBeGreaterThan(25);
  else {
   expect(pose.lift).toBe(0);
   expect(pose.frame).toBeGreaterThanOrEqual(4);
   expect(pose.frame).toBeLessThan(16);
  }
  active.elapsed=m.start+m.duration+.01;
  expect(sample(2)).toMatchObject({frame:23,lift:0});
 }
});

it('repeats the windup for delayed pulses but not individual shards of a volley',()=>{
 const tree=setup('treant',1), pulse=tree.cast();
 pulse.elapsed=pulse.zones[1].at-.02;
 expect(tree.sample(1).frame).toBe(19);
 const golem=setup('golem'), volley=golem.cast();
 volley.elapsed=volley.zones[1].at-.02;
 expect(golem.sample(1).frame).toBe(21);
});
