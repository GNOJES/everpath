import { expect, it } from 'vitest';
import { parseSave } from '../src/game/save';
import { GameSimulation } from '../src/game/simulation';

function setup(hero: 'archer' | 'mage') {
 const sim = new GameSimulation(hero, parseSave(null), () => .5);
 Object.assign(sim, {attackTimer:999,spawnTimer:999});
 const s=sim.state, p=s.player;
 s.enemies=[]; s.xpNext=9999;
 function target(range:number,hp=3000) {
  const e=sim.spawnEnemy('brute',p.x,p.y-range)!;
  e.hp=e.maxHp=hp;
  return e;
 }
 function ticks(n:number, y=0) {
  for (let i=0;i<n;i++) sim.update(1/60,{x:0,y});
 }
 return {sim,s,p,target,ticks};
}

it('keeps renewing frost on an elite without immunity, then releases it after the last arrow', () => {
 const {sim,s,target,ticks}=setup('archer');
 const e=target(115);
 e.elite=true;
 s.evolved=true; s.weaponLevel=5; s.skills.pierce=4;
 Object.assign(sim,{attackTimer:0});
 ticks(25);
 const firstExpiry=e.chilledUntil!, timer=e.timer;
 for (let i=0;i<100;i++) {
  ticks(1);
  expect(e.chilledUntil).toBeGreaterThan(s.elapsed);
  expect(e.timer).toBe(timer);
 }
 expect(e.chilledUntil).toBeGreaterThan(firstExpiry+1);
 Object.assign(sim,{attackTimer:999});
 ticks(75);
 expect(e.timer).toBeLessThan(timer);
});

it.each([['boss',.5],['briar',.5],['warden',.8]] as const)('scales chase and attack readiness for %s', (kind,factor) => {
 function run(chilled:boolean) {
  const {sim,p,ticks}=setup('archer');
  const e=sim.spawnEnemy(kind,p.x,p.y-255)!;
  const start=e.y;
  e.timer=10; e.phase='chase';
  if (chilled) e.chilledUntil=1;
  ticks(30);
  return {travel:e.y-start,timer:e.timer};
 }
 const base=run(false), cold=run(true);
 expect(base.travel).toBeGreaterThan(0);
 expect(cold.travel).toBeCloseTo(base.travel*factor);
 expect(cold.timer).toBeCloseTo(10-.5*factor);
});

it('does not stretch a telegraphed charge', () => {
 const {sim,p,ticks}=setup('archer');
 const e=sim.spawnEnemy('boss',p.x,p.y-255)!;
 e.timer=.5; e.phase='warn'; e.chilledUntil=1;
 ticks(15);
 expect(e.timer).toBeCloseTo(.25);
});

it('keeps a fixed anchor through the target death and sweeps the line with the archer', () => {
 const {s,p,target,ticks}=setup('archer');
 s.timeStopRemaining=4; s.skills.forkShot=4;
 const fixed=target(300,1), other=target(150), beyond=target(400);
 other.x+=60;
 ticks(1);
 expect(fixed.hp).toBeLessThanOrEqual(0);
 expect(s.moonString?.anchor).toEqual({x:p.x,y:p.y-300});
 expect(other.hp).toBe(3000);
 p.x+=120;
 ticks(1);
 expect(other.hp).toBe(2954);
 p.x-=120;
 ticks(48);
 expect(other.hp).toBe(2954);
 expect(beyond.hp).toBe(3000);
});

it('limits each enemy to six ticks, even during time stop, with no overlapping string', () => {
 const {s,target,ticks}=setup('archer');
 s.timeStopRemaining=4; s.skills.forkShot=4;
 const e=target(210), close=target(70);
 ticks(30);
 expect(e.hp).toBe(2954);
 ticks(1);
 expect(e.hp).toBe(2908);
 ticks(150);
 expect(s.moonString).toBeUndefined();
 for(const enemy of [e,close]) expect(enemy.hp).toBe(3000-6*46);
 expect(s.projectiles).toHaveLength(0);
});

it('waits for the mastered string cooldown at maximum 30% passive haste', () => {
 const {s,target,ticks}=setup('archer');
 s.skills.forkShot=4; s.passives.haste=5; s.timeStopRemaining=10;
 const e=target(210);
 ticks(1);
 expect(s.moonString).toBeDefined();
 ticks(180);
 expect(s.moonString).toBeUndefined();
 const hp=e.hp;
 ticks(Math.floor(9 * 60 / 1.30) - 181);
 expect(s.moonString).toBeUndefined();
 expect(e.hp).toBe(hp);
 ticks(2);
 expect(s.moonString).toBeDefined();
 expect(e.hp).toBe(hp-46);
});

it('loses the delayed explosion if burn kills the target and never splashes', () => {
 const {s,target,ticks}=setup('mage');
 s.timeStopRemaining=3; s.skills.fire=4;
 const e=target(150,30), nearby=target(155,20);
 ticks(2);
 expect(e.brand).toBeDefined();
 ticks(135);
 expect(e.hp).toBeLessThanOrEqual(0);
 expect(nearby.hp).toBe(20);
 expect(s.effects.some(effect=>effect.kind==='fire')).toBe(false);
});

it('relays only on kills at 150ms intervals, starting with the lowest HP and stopping at six', () => {
 const {s,target,ticks}=setup('mage');
 s.timeStopRemaining=3; s.skills.duskSeal=4;
 const victims=Array.from({length:7},(_,i)=>target(110+i*15,20-i)).reverse();
 ticks(1);
 for (let i=0;i<6;i++) {
  expect(victims[i].hp).toBeLessThanOrEqual(0);
  ticks(8);
  expect(s.kills).toBe(i+1);
  ticks(1);
 }
 ticks(15);
 expect(victims[6].hp).toBe(20);
});

it('decays by 10% at mastery and stops if a relay strike is not lethal', () => {
 const {s,target,ticks}=setup('mage');
 s.timeStopRemaining=3; s.skills.duskSeal=4;
 target(90,20);
 const next=target(140,130), last=target(150,200);
 ticks(70);
 expect(next.hp).toBeCloseTo(130-135*.9);
 expect(last.hp).toBe(200);
});
