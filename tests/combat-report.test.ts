import { expect, it } from 'vitest';
import { actualDps } from '../src/game/combat-report';
import { HEROES } from '../src/game/config';
import { utilitySkills } from '../src/game/progression';
import { parseSave, SaveStore } from '../src/game/save';
import { serializeSave, readValidSave } from '../src/game/save-recovery';
import { GameSimulation } from '../src/game/simulation';
import type { HeroId, SkillId } from '../src/game/types';
import { seededRandom } from './helpers/playtest';

function arena(hero: HeroId) {
 const sim = new GameSimulation(hero, parseSave(null), seededRandom(42));
 Object.assign(sim, { spawnTimer: Infinity });
 sim.gainXp = () => {};
 return sim;
}
function acquire(sim: GameSimulation, id: SkillId) {
 sim.state.status = 'upgrade';
 sim.state.choices = [{ id: 'skill:' + id } as typeof sim.state.choices[number]];
 expect(sim.chooseUpgrade('skill:' + id)).toBe(true);
}
for (const hero of ['warrior','archer','mage'] as const) {
 for (const id of HEROES[hero].skills.filter(id => !utilitySkills.has(id))) {
  it(`${hero} attributes the entire ${id} cast and weapon to the right rows`, () => {
   const sim = arena(hero);
   const s = sim.state;
   acquire(sim, id);
   s.skills[id] = 4;
   s.evolved = true;
   s.weaponLevel = 5;
   s.timeStopRemaining = 12;
   const foes = Array.from({ length: 12 }, (_,i) => {
    const e = sim.spawnEnemy('brute', s.player.x + (i%3-1)*13, s.player.y - 44 - 26*Math.floor(i/3))!;
    e.hp = e.maxHp = i % 2 ? 5000 : 17;
    return e;
   });
   const anchor = sim.spawnEnemy('brute',s.player.x,s.player.y-235)!;
   anchor.hp = anchor.maxHp = 5000;
   foes.push(anchor);
   for (let frame=0;frame<240;frame++) sim.update(1/30);
   const report = sim.result().report!;
   expect(Object.keys(report.attacks).sort()).toEqual(['weapon',id].sort());
   expect(report.attacks[id]!.damage).toBeGreaterThan(0);
   expect(report.attacks.weapon!.damage).toBeGreaterThan(0);
   const rows = Object.values(report.attacks);
   expect(rows.reduce((n,r)=>n+r.damage,0)).toBeCloseTo(foes.reduce((n,e)=>n+e.maxHp-Math.max(e.hp,0),0),6);
   expect(rows.reduce((n,r)=>n+r.kills,0)).toBe(s.kills);
   expect(s.kills).toBe(foes.filter(e=>e.hp<=0).length);
  });
 }
}

it('splits a cold arrow once, after bonuses and overkill, including a pierced kill', () => {
 const sim = arena('archer'), s = sim.state;
 acquire(sim, 'pierce');
 s.relicStats.bossDamageBonus = .5;
 const a = sim.spawnEnemy('brute',10,10)!, b = sim.spawnEnemy('brute',10,10)!;
 a.elite = b.elite = true;
 a.hp = 12; b.hp = 4;
 sim.damageEnemy(a, 15, 0, undefined, 'weapon', 6);
 sim.damageEnemy(b, 15, 0, undefined, 'weapon', 6);
 sim.damageEnemy(b, 15, 0, undefined, 'weapon', 6);
 expect(sim.result().report!.attacks).toMatchObject({weapon:{damage:13,kills:1},pierce:{damage:3,kills:1}});
});

it('times DPS from acquisition across upgrades, pauses, and time stop', () => {
 const sim = arena('mage');
 for(let i=0;i<30;i++)sim.update(1/30);
 acquire(sim,'meteor');
 sim.pause(); sim.update(.5); sim.resume();
 sim.state.timeStopRemaining = 3;
 for(let i=0;i<60;i++) {
  if (i===30) acquire(sim,'meteor');
  sim.update(1/30);
 }
 sim.damageEnemy(sim.spawnEnemy('brute',0,0)!, 12, 0, undefined, 'meteor');
 const report = sim.result().report!;
 expect(report.seconds).toBeCloseTo(3);
 expect(actualDps(report,report.attacks.meteor!)).toBeCloseTo(6);
 expect(actualDps(report,report.attacks.weapon!)).toBe(0);
});

it('counts only lost HP, keeps three recent hits and leaves lethal damage capped', () => {
 const sim = arena('warrior'), s=sim.state, p=s.player;
 const e=sim.spawnEnemy('boss',0,0)!;
 p.shield=1;
 sim.damagePlayer(50,'contact',e);
 p.invincible=0;
 s.passives.speed=3;
 Object.assign(sim,{random:()=>0});
 sim.damagePlayer(50,'projectile',e,true);
 expect(sim.result().report!.recent).toEqual([]);
 s.relicStats.damageReduction=.25;
 p.hp=10;
 for(const cause of ['ground','charge','ground','slam'] as const) {
  p.invincible=0;
  sim.damagePlayer(4,cause,e,false,e);
  sim.damagePlayer(50,'contact',e);
 }
 const report=sim.result().report!;
 expect(report.taken).toEqual({ground:{damage:6,hits:2},charge:{damage:3,hits:1},slam:{damage:1,hits:1}});
 expect(report.recent.map(h=>h.cause)).toEqual(['slam','ground','charge']);
 expect(report.recent[0].attacker?.kind).toBe('boss');
});

it('snapshots stats across a checkpoint, history and recovery without mutating prior saves', () => {
 const sim=arena('warrior');
 Object.assign(sim.state,{act:2,actNode:'swamp_2',route:['forest_1','swamp_2']});
 acquire(sim,'blade');
 sim.damageEnemy(sim.spawnEnemy('slime',11,30)!,999,0,undefined,'blade');
 sim.damagePlayer(4,'contact',sim.state.player,false,{kind:'skeleton'});
 const cp=sim.createCheckpoint();
 const data=parseSave(null);
 data.checkpoint=cp;
 const saved=readValidSave(serializeSave(data,parseSave),parseSave)!;
 const next=new GameSimulation('warrior',saved,()=>.5,0,{checkpoint:saved.checkpoint});
 expect(next.result().report).toEqual(cp.report);
 next.damageEnemy(next.spawnEnemy('slime',11,30)!,999);
 expect(cp.report!.attacks.weapon!.kills).toBe(0);
 const store=new SaveStore(undefined,saved);
 const r=next.result();
 store.settle(r);
 const restored=readValidSave(serializeSave(store.data,parseSave),parseSave)!;
 expect(restored.history[0].report).toEqual(r.report);
 delete cp.report;
 const legacy=new GameSimulation('warrior',data,()=>.5,0,{checkpoint:cp});
 expect(legacy.result().report).toMatchObject({partial:true,seconds:0,attacks:{blade:{kills:0}}});
});

it.each([['skeleton','projectile'],['shaman','ground']] as const)('keeps the %s source after the caster dies', (kind,cause) => {
 const sim=arena('mage'), s=sim.state;
 const e=sim.spawnEnemy(kind,s.player.x,s.player.y-170)!;
 e.timer=0;
 sim.update(1/30);
 sim.damageEnemy(e,999);
 for(let tick=0;tick<60;tick++) sim.update(1/30);
 const report=sim.result().report!;
 expect(report.recent).toHaveLength(1);
 expect(report.recent[0]).toMatchObject({cause,attacker:{kind}});
 expect(report.taken[cause]!.damage).toBeCloseTo(s.player.maxHp-s.player.hp);
});

it('identifies regional rush contact without changing its evasion and feedback rules', () => {
 const sim=arena('warrior'), s=sim.state;
 Object.assign(s,{act:2,actNode:'canyon_2'});
 const e=sim.spawnEnemy('goblin',s.player.x,s.player.y-100)!;
 e.timer=0;
 Object.assign(sim,{attackTimer:10});
 for(let tick=0;tick<34;tick++) sim.update(1/30);
 expect(sim.result().report!.recent[0]).toMatchObject({cause:'charge',attacker:{kind:'goblin'},node:'canyon_2'});
});
