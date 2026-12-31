import { expect, it } from 'vitest';
import { GameSimulation } from '../src/game/simulation';
import { parseSave } from '../src/game/save';

function duel(evolved = false) {
 const sim = new GameSimulation('warrior', parseSave(null), () => .5);
 const s = sim.state, p = s.player;
 s.enemies = [];
 s.evolved = evolved;
 Object.assign(sim, { attackTimer: 0, spawnTimer: 999 });
 const wolf = sim.spawnEnemy('boss', p.x, p.y - 70)!;
 wolf.speed = 0;
 wolf.phase = 'recover';
 wolf.timer = 2;
 for (let i=0; i<10 && wolf.hp === wolf.maxHp; i++) sim.update(.05);
 expect(wolf.hp).toBeLessThan(wolf.maxHp);
 Object.assign(wolf, {x:p.x,y:p.y});
 Object.assign(sim,{attackTimer:999});
 return {sim,s,p,wolf};
}

it.each([false,true])('suppresses ordinary contact for 0.7 combat seconds after a real sword hit, evolved=%s', evolved => {
 const {sim,p,wolf} = duel(evolved);
 const hp = p.hp;
 sim.pause();
 for(let i=0;i<20;i++)sim.update(.05);
 sim.resume();
 for(let i=0;i<13;i++)sim.update(.05);
 expect(p.hp).toBe(hp);
 expect(p.invincible).toBe(0);
 sim.update(.049);
 expect(p.hp).toBe(hp);
 sim.update(.001);
 expect(p.hp).toBeCloseTo(hp-wolf.damage);
 expect(p.invincible).toBe(.4);
});

it('does not consume a shield or protect against a second wolf', () => {
 const {sim,p} = duel();
 p.shield = 1;
 sim.update(.01);
 expect(p.shield).toBe(1);
 expect(p.invincible).toBe(0);
 sim.spawnEnemy('boss',p.x,p.y);
 sim.update(.01);
 expect(p.shield).toBe(0);
});

it('keeps dash and slam damage from the struck wolf', () => {
 const {sim,s,p,wolf} = duel();
 wolf.phase = 'dash';
 wolf.timer = .2;
 const hp = p.hp;
 sim.update(.01);
 expect(p.hp).toBeCloseTo(hp-wolf.damage);
 expect(sim.result().report?.recent[0].cause).toBe('charge');
 p.invincible = 0;
 wolf.phase = 'recover';
 s.hazards.push({ id:901, x:p.x, y:p.y, radius:60, delay:.01, life:.3, damage:18,
  owner:'enemy', kind:'slam', fired:false, windup:.01, impactSound:'grormSlam' });
 sim.update(.02);
 expect(sim.result().report?.recent[0].cause).toBe('slam');
 expect(p.hp).toBeCloseTo(hp-wolf.damage-18);
});

it('does not guard on a miss, a skill, a different enemy, a later act or another hero', () => {
 const {sim,p} = duel();
 const other = sim.spawnEnemy('boss',p.x,p.y)!;
 expect(other.contactGuardUntil).toBeUndefined();
 for (const skill of ['blade','whirl','sunder'] as const) sim.damageEnemy(other,5,0,undefined,skill);
 expect(other.contactGuardUntil).toBeUndefined();
 const ent = sim.spawnEnemy('briar',p.x,p.y)!;
 sim.damageEnemy(ent,5);
 expect(ent.contactGuardUntil).toBeUndefined();
 sim.state.act=2;
 sim.damageEnemy(other,5);
 expect(other.contactGuardUntil).toBeUndefined();
 for(const hero of ['archer','mage'] as const){
  const run = new GameSimulation(hero,parseSave(null));
  const wolf = run.spawnEnemy('boss',p.x,p.y)!;
  run.damageEnemy(wolf,5);
  expect(wolf.contactGuardUntil).toBeUndefined();
 }
});
