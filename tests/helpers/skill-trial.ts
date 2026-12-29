import { HEROES, SKILLS, skillRankLimit, isBoss } from '../../src/game/config';
import { GameSimulation } from '../../src/game/simulation';
import { parseSave } from '../../src/game/save';
import type { HeroId, SkillId, Vec } from '../../src/game/types';
import { WORLD_NODES, chooseActEnemyKind, type WorldNode } from '../../src/game/world-map';
import { Pilot, seededRandom } from './playtest';

export const trialRegions = WORLD_NODES.filter(node => node.act > 1);
export const trialSeeds = [42,271,2026,91,777,4096,13,57,310,6841,8089,16381];
export type TrialSkill = SkillId | 'none';
export type Scene = 'crowd' | 'boss';
export function skillTrial(hero: HeroId, skill: TrialSkill, region: WorldNode, seed: number, scene: Scene, evolved=false, companions: SkillId[] = [], basicRank: 1 | 3 = 3) {
 if (skill !== 'none' && !HEROES[hero].skills.includes(skill)) throw Error('Wrong hero skill');
 const save=parseSave(null);
 Object.assign(save.upgrades,{hp:20,attack:20,speed:20,gold:20});
 // Damage-number effects consume RNG. Keep the exact same roster even when hit counts differ.
 const spawn=seededRandom(seed), combat=seededRandom(seed+1000);
 let spawning=false;
 const sim=new GameSimulation(hero,save,()=>spawning ? spawn() : combat());
 const s=sim.state, pilot=new Pilot('reactive');
 const solo=scene==='boss';
 const rank=skill==='none' ? 0 : skillRankLimit(SKILLS[skill]);
 Object.assign(s,{act:region.act,actNode:region.id,actDuration:region.duration,finalSpawned:solo,
  actElapsed:solo ? 360 : 190,elapsed:solo ? 360 : 190,nextBoss:Infinity,level:26,weaponLevel:evolved ? 5 : basicRank,evolved});
 Object.assign(s.passives,{power:3,haste:3,vitality:3});
 // Fixed-length damage exposure, no upgrades, extra spawns or early deaths.
 Object.assign(sim,{spawnTimer:Infinity});
 sim.gainXp=()=>{};
 s.player.hp=s.player.maxHp=1e6;
 for (const id of companions) {
  if (id===skill || !HEROES[hero].skills.includes(id)) throw Error('Invalid companion');
  s.skills[id]=skillRankLimit(SKILLS[id]);
 }
 if(skill!=='none') s.skills[skill]=rank;
 const push = {hits:0, survivors:0, fresh:0, oneShot:0, distance:0};
 const fresh = new WeakSet<object>();
 let received=0,damage=0,casts=0,blocked=0,contact=0,shots=0,near=0;
 // Isolate only damage delivered synchronously by the selected skill. Projectiles
 // and delayed fields are deliberately excluded from this secondary metric.
 let instantDamage=0, instantKills=0, aliveFrames=0;
 const castsAPI = sim as unknown as { castSkill(id: SkillId, ...args: unknown[]): boolean };
 const cast = castsAPI.castSkill.bind(sim);
 castsAPI.castSkill=(id,...args)=>{
  const previousDamage=damage, previousKills=s.kills;
  const result=cast(id,...args);
  if (id===skill) {
   instantDamage+=damage-previousDamage;
   instantKills+=s.kills-previousKills;
  }
  return result;
 };
 const deal=sim.damageEnemy.bind(sim);
 sim.damageEnemy=(enemy,...rest)=>{
  const before=Math.max(0,enemy.hp);
  if (before===enemy.maxHp) fresh.add(enemy); else fresh.delete(enemy);
  deal(enemy,...rest);
  damage+=before-Math.max(0,enemy.hp);
 };
 sim.onFeedback=event=>{
  if (event.kind==='shove') {
   push.hits++;
   if (fresh.has(event.enemy)) {
    push.fresh++;
    if (event.enemy.hp<=0) push.oneShot++;
   }
   if (event.enemy.hp>0) {
    push.survivors++;
    push.distance+=Math.hypot(event.from.x-event.to.x,event.from.y-event.to.y);
   }
  }
  if(event.kind==='hurt') {
   received+=event.amount;
   if(event.cause==='contact') contact+=event.amount;
   if(event.cause==='projectile') shots+=event.amount;
  }
 };
 sim.onSound=cue=>{
  if(cue===skill) casts++;
  if(cue==='shieldBlock') blocked++;
 };
 if(solo) {
  const boss=sim.spawnEnemy('warden',90+spawn()*252,185+spawn()*115)!;
  boss.hp=boss.maxHp=1e6;
 }
 const seconds=42;
 let direction:Vec={x:0,y:0};
 for(let frame=0;frame<seconds*30;frame++) {
  // 90 enemies over 30 s. Same 60/40 entrances, elite rolls and shaman substitution in each arm.
  if(!solo && frame<900 && frame%10===0) {
   spawning=true;
   const index=frame/10;
   const roll=chooseActEnemyKind(region.id,s.actElapsed,spawn);
   const kind=roll==='shaman' && index%8!==0 ? 'brute' : roll;
   const side=index%5<2, left=index%5===0;
   const x=side ? (left ? -18 : 450) : 28+376*spawn(), y=side ? 112+64*spawn() : -18;
   const enemy=sim.spawnEnemy(kind,x,y)!;
   if(side) enemy.entryTarget={x:left ? 8 : 424,y:y+12};
   spawning=false;
  }
  if(frame%3===0) {
   direction=pilot.direction(s);
   near+=s.enemies.filter(e=>!isBoss(e.kind)&&Math.hypot(e.x-s.player.x,e.y-s.player.y)<100).length;
  }
  sim.update(1/30,direction);
  aliveFrames+=s.enemies.length;
 }
 if(s.status!=='running'||s.spawned!==(solo ? 1 : 90)) throw Error('Incomplete trial');
 const rows = sim['report'].attacks;
 const actual = Object.values(rows).reduce((sum,r)=>sum+r.damage,0);
 if (Math.abs(actual-damage)>1e-5) throw Error('Damage attribution mismatch');
 const own = rows[skill==='none' ? 'weapon' : skill];
 return {weapon:s.weaponLevel,ownDps:(own?.damage ?? 0)/seconds,ownKills:own?.kills ?? 0,hero,skill,rank,companions,push,instantDamage,instantKills,aliveSeconds:aliveFrames/30,region:region.id,seed,scene,evolved,casts,damage,dps:damage/seconds,received,
  kills:s.kills,escaped:s.escaped,contact,shots,blocked,near:near/(seconds*10)};
}
