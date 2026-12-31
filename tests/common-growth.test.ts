import { describe, expect, it } from 'vitest';
import { HEROES, SKILLS } from '../src/game/config';
import { availableUpgrades, rollUpgrades } from '../src/game/progression';
import { applyBlessing, applyRelic } from '../src/game/relics';
import { parseSave } from '../src/game/save';
import { GameSimulation } from '../src/game/simulation';
import { attackSkillStats } from '../src/game/skill-stats';
import { renderPauseSkills } from '../src/ui/pause-skills';

describe('common growth and relics', () => {
 it.each(['warrior','archer','mage'] as const)('%s separates damage and attack frequency from rank', hero => {
  const save = parseSave(null);
  save.upgrades.attack = 20;
  const sim = new GameSimulation(hero,save);
  const s = sim.state;
  const base = sim.damage;
  expect(base).toBeCloseTo(HEROES[hero].weaponDamage * 2.5);
  s.passives.power = s.passives.haste = 5;
  applyRelic(s,'wolf_fang');
  applyRelic(s,'thorn_crest');
  expect(sim.damage).toBeCloseTo(base * 1.3 * 1.1);
  expect(sim.haste).toBeCloseTo(1.4);
  for (const rank of [1,2,3,4,5]) {
   s.weaponLevel = rank;
   expect(sim.weaponHaste).toBeCloseTo(1.4);
  }
  s.evolved = true;
  expect(sim.weaponHaste).toBeCloseTo(1.65);
  for (const id of HEROES[hero].skills) {
   const skill = SKILLS[id];
   if (!skill.cooldown || skill.damageByRank) continue;
   const stats = [1,2,3,4].map(rank => attackSkillStats(id,rank,sim.power,sim.haste));
   for (const row of stats) expect(row.cooldown).toBeCloseTo(skill.cooldown / 1.4);
   expect(stats[3].damage).toBeCloseTo(stats[2].damage * 1.32);
  }
 });

 it.each([['power','might'],['haste','fervor'],['vitality','vital']] as const)('withholds %s blessing from hands and rerolls until mastered', (passive, blessing) => {
  const s = new GameSimulation('warrior',parseSave(null)).state;
  Object.assign(s, {act:2,level:33,weaponLevel:5,evolved:true,skills:{shield:3,whirl:4,blade:4,bash:4,lunge:4}});
  s.passives = {power:5,haste:5,vitality:5,speed:3};
  s.passives[passive] = 4;
  const ids = () => availableUpgrades(s).map(c=>c.id);
  expect(ids()).toContain('passive:'+passive);
  expect(ids()).not.toContain('blessing:'+blessing);
  const first = rollUpgrades(s,()=>0);
  const next = rollUpgrades(s,()=>0,first);
  for (const hand of [first,next]) {
   expect(new Set(hand.map(c=>c.id)).size).toBe(3);
   expect(hand.map(c=>c.id)).not.toContain('blessing:'+blessing);
  }
  s.passives[passive]++;
  expect(ids()).toContain('blessing:'+blessing);
  expect(ids()).not.toContain('passive:'+passive);
  s.act = 1;
  expect(ids()).toEqual([]);
 });

 it.each([40,30,20])('consumes shields singly and recharges after %is even with maximum haste', duration => {
  const sim = new GameSimulation('warrior',parseSave(null));
  Object.assign(sim,{spawnTimer:Infinity});
  const s = sim.state, p = s.player;
  s.skills.shield = (50-duration)/10;
  s.passives.haste = 5;
  applyRelic(s,'thorn_crest');
  sim.update(.05);
  expect(p.shield).toBe(1);
  applyRelic(s,'moonwell_flask');
  expect(p.shield).toBe(3);
  for (const count of [2,1,0]) {
   p.invincible = 0;
   sim.damagePlayer(100);
   expect(p.shield).toBe(count);
   expect(p.hp).toBe(p.maxHp);
  }
  expect(renderPauseSkills(sim)).toContain('재충전 '+duration+'초');
  for(let i=1;i<duration*20;i++) sim.update(.05);
  expect(p.shield).toBe(0);
  sim.update(.025);
  expect(p.shield).toBe(0);
  sim.update(.05);
  expect(p.shield).toBe(1);
 });

 it('restores two shields and extended time stop at a new act checkpoint', () => {
  const sim = new GameSimulation('mage',parseSave(null));
  const s = sim.state;
  applyRelic(s,'chronos_sand');
  applyRelic(s,'moonwell_flask');
  const restored = new GameSimulation('mage',parseSave(null),Math.random,0,{checkpoint:sim.createCheckpoint()});
  expect(restored.state.player.shield).toBe(2);
  expect(restored.activateTimeStop()).toBe(true);
  expect(restored.state.timeStopRemaining).toBe(2.5);
 });

 it('combines relic and blessing bonuses with healing capped at the updated maximum', () => {
  const s = new GameSimulation('mage',parseSave(null)).state;
  s.player.hp = 10;
  s.player.maxHp = 200;
  applyRelic(s,'campfire_ember');
  expect(s.player.maxHp).toBe(250);
  expect(s.player.hp).toBe(123);
  applyBlessing(s,'blessing:vital');
  expect(s.player.maxHp).toBe(255);
  expect(s.player.hp).toBe(143);
  applyRelic(s,'iron_ward');
  applyRelic(s,'expedition_pack');
  applyRelic(s,'gold_compass');
  applyRelic(s,'giant_slayer');
  applyBlessing(s,'blessing:fervor');
  expect(s.player.maxHp).toBe(280);
  expect(s.player.hp).toBe(280);
  expect(s.rerolls).toBe(3);
  expect(s.relicStats).toMatchObject({magnetBonus:0,hasteBonus:.04,damageReduction:.10,goldBonus:.35,bossDamageBonus:.15});
  expect(s.relicStats.xpBonus).toBeCloseTo(.22);
 });

 it('counts missed drops per act and heals 30% on contact after the third minute', () => {
  const sim = new GameSimulation('archer',parseSave(null),()=>.5);
  const s = sim.state, p = s.player;
  Object.assign(sim,{spawnTimer:Infinity});
  const drop = () => {
   const enemy = sim.spawnEnemy('slime',p.x,p.y)!;
   enemy.seed = 0;
   sim.damageEnemy(enemy,1e8);
  };
  for (const node of [null,'swamp_2','ruins_3'] as const) {
   if (node) {
    s.status = 'crossroad';
    expect(sim.chooseCrossroad(node)).toBe(true);
    expect(sim.chooseRelic(s.relicChoices[0].id)).toBe(true);
   }
   s.nextBoss = Infinity;
   s.elapsed = s.act * 600 - 421;
   s.actElapsed = 179;
   drop();
   expect(s.pickups).toHaveLength(0);
   s.elapsed++;
   s.actElapsed++;
   drop(); drop(); drop();
   expect(s.pickups.map(x=>x.kind)).toEqual(node ? ['heal'] : ['heal','heal']);
   if (!node) continue;
   p.hp = 20;
   sim.update(.01);
   expect(p.hp).toBeCloseTo(20 + p.maxHp * .3);
   expect(s.pickups).toHaveLength(0);
   drop();
   expect(s.pickups).toHaveLength(0);
  }
 });
});

it('scales the new Deadeye rank table once, retaining range, mastery and haste', () => {
 const sim = new GameSimulation('archer', parseSave(null));
 const expected = [70, 110, 155, 90 * 1.8 * 1.32];
 for (const [index, base] of expected.entries()) {
  const stats = attackSkillStats('deadeye', index + 1, sim.power * 1.2, 1.3);
  expect(stats.damage).toBeCloseTo(base * 1.2);
  expect(stats.cooldown).toBeCloseTo(2.743902 / 1.3);
  expect(stats.radius).toBe(370 + 16 * Math.min(index, 2));
 }
});
