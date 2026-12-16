import { describe, expect, it } from 'vitest';
import { GameSimulation } from '../src/game/simulation';
import { parseSave } from '../src/game/save';
import { act3Threats } from './helpers/act3-steering';
import { Pilot } from './helpers/playtest';

function encounter() {
 const sim = new GameSimulation('mage',parseSave(null),()=>.6);
 Object.assign(sim.state,{act:3,actNode:'ruins_3',nextBoss:Infinity});
 return sim;
}
const left = {x:-1,y:0}, right = {x:1,y:0}, up = {x:0,y:-1}, down = {x:0,y:1};

it('distinguishes approaching, receding and crossing arrows even between movement samples', () => {
 const s = encounter().state;
 const shot = {id:1,kind:'enemy' as const,x:s.player.x-60,y:s.player.y,vx:155,vy:0,life:3.5,damage:12,radius:4,pierce:1,hit:new Set<number>()};
 s.projectiles.push(shot);
 const cost = act3Threats(s,'predictive')!;
 expect(cost(left)).toBeGreaterThan(cost(up));
 expect(cost(right)).toBe(0);
 expect(act3Threats(s,'tells')).toBeUndefined();
 shot.vx = -155;
 expect(cost(left)).toBe(0);
 shot.vx=620;
 expect(cost(left)).toBeGreaterThan(0);
 s.timeStopRemaining=1;
 expect(act3Threats(s,'predictive')!(left)).toBe(0);
});

it('crossing the lane of a live arrow is safer inside the wind ward', () => {
 const s = encounter().state;
 s.projectiles.push({id:1,kind:'enemy',x:s.player.x,y:s.player.y-60,vx:0,vy:155,life:3.5,damage:12,radius:4,pierce:1,hit:new Set()});
 expect(act3Threats(s,'predictive')!({x:0,y:0})).toBeGreaterThan(0);
 s.skills.windWard=4;
 expect(act3Threats(s,'predictive')!({x:0,y:0})).toBe(0);
});

describe('visible Act III warnings', () => {
 it('prefers a gap between the volley rays and ignores the cue outside Act III', () => {
  const sim = encounter(), s = sim.state;
  const e = sim.spawnEnemy('skeleton',216,305)!;
  e.timer=0;
  sim.update(.05);
  const cost = act3Threats(s,'tells')!;
  expect(cost(down)).toBeGreaterThan(cost({x:.6,y:.8}));
  expect(act3Threats(s,'legacy')).toBeUndefined();
  s.act=2;
  expect(act3Threats(s,'predictive')).toBeUndefined();
 });
 it('recognizes both the inner and outer exits of the ring', () => {
  const sim = encounter(), s = sim.state;
  s.actNode='citadel_3';
  const e=sim.spawnEnemy('brute',216,426)!;
  e.timer=0;
  sim.update(.05);
  const cost=act3Threats(s,'tells')!;
  expect(cost(up)).toBe(0);
  expect(cost(down)).toBe(0);
  expect(cost(right)).toBeGreaterThan(0);
 });
 it('prefers leaving the rush lane and ignores the lane when its caster dies', () => {
  const sim = encounter(), s = sim.state;
  s.actNode='caldera_3';
  const e=sim.spawnEnemy('goblin',216,310)!;
  e.timer=0;
  sim.update(.05);
  const cost=act3Threats(s,'tells')!;
  expect(cost(up)).toBeGreaterThan(cost(left));
  e.hp=0;
  expect(act3Threats(s,'predictive')).toBeUndefined();
 });
 for (const [node,role,gap] of [['ruins_3','skeleton',235],['citadel_3','brute',95],['caldera_3','goblin',195]] as const) {
  it(node + ' moves safely through a full attack at 10 Hz', () => {
   const sim=encounter(), s=sim.state;
   s.actNode=node;
   const enemy=sim.spawnEnemy(role,216,515-gap)!;
   enemy.timer=0;
   enemy.hp=enemy.maxHp=2000;
   const pilot=new Pilot('reactive');
   let direction = down;
   sim.update(1/30);
   expect(enemy.regionalMove).toBeDefined();
   for (let frame=0;frame<(node==='ruins_3'?96:45);frame++) {
    if(frame%3===0) direction=pilot.direction(s);
    sim.update(1/30,direction);
   }
   expect(enemy.regionalMove).toBeUndefined();
   expect(s.player.hp).toBe(s.player.maxHp);
  });
 }
});

it.each(['swamp_2','canyon_2'] as const)('plans around landings and incoming arrows in %s', node => {
 const sim = encounter(), s = sim.state;
 Object.assign(s,{act:2,actNode:node});
 const jumper = sim.spawnEnemy('bat',s.player.x,s.player.y-150)!;
 jumper.timer=0;
 sim.update(.05);
 const still = {x:0,y:0};
 expect(act3Threats(s,'previous2')).toBeUndefined();
 const landing = act3Threats(s,'predictive')!;
 expect(landing(still)).toBeGreaterThan(landing(left));
 jumper.hp=0;
 s.projectiles.push({id:1,kind:'enemy',x:s.player.x,y:s.player.y-60,vx:0,vy:155,life:3.5,damage:12,radius:4,pierce:1,hit:new Set()});
 expect(act3Threats(s,'previous2')).toBeUndefined();
 expect(act3Threats(s,'predictive')!(still)).toBeGreaterThan(0);
});
