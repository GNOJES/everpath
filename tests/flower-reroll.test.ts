import { expect, it } from 'vitest';
import { decodeBackup, encodeBackup } from '../src/game/backup';
import { parseSave, SaveStore } from '../src/game/save';
import { GameSimulation } from '../src/game/simulation';
import { FLOWER_VINES, HEROES, SKILLS, skillRankLimit } from '../src/game/config';
import type { HeroId } from '../src/game/types';

it('preserves old balances and payments, buys permanent charges and refunds actual prices', () => {
 const store = new SaveStore({getItem: () => null, setItem: () => {}});
 store.data.gold = 10000;
 store.purchase('attack');
 const legacy = JSON.parse(encodeBackup(store.data));
 delete legacy.save.upgrades.reroll;
 delete legacy.save.upgradePayments.reroll;
 expect(decodeBackup(JSON.stringify(legacy))).toEqual(store.data);
 expect(store.data.upgrades.reroll).toBe(0);
 for (const price of [1500, 3000, 5000]) {
  const before = store.data.gold;
  expect(store.purchase('reroll')).toBe(true);
  expect(before - store.data.gold).toBe(price);
 }
 expect(store.purchase('reroll')).toBe(false);
 expect(decodeBackup(encodeBackup(store.data))).toEqual(store.data);
 expect(store.downgrade('reroll')).toBe(true);
 expect(store.data.gold).toBe(5480);
});

it('rerolls three candidates without granting a level, and refills only on a new run', () => {
 const save = parseSave(null);
 save.upgrades.reroll = 1;
 const sim = new GameSimulation('mage', save, () => .4);
 sim.gainXp(sim.state.xpNext);
 const original = sim.state.choices.map(c => c.id);
 const level = sim.state.level;
 expect(sim.rerollChoices()).toBe(true);
 expect(sim.state.choices).toHaveLength(3);
 expect(sim.state.choices.every(c => !original.includes(c.id))).toBe(true);
 expect(sim.state.level).toBe(level);
 expect(sim.rerollChoices()).toBe(false);
 expect(sim.chooseUpgrade(sim.state.choices[0].id)).toBe(true);
 expect(sim.state.status).toBe('running');
 expect(new GameSimulation('mage', save).state.rerolls).toBe(1);
});

it('keeps guaranteed recovery and evolution, and saves charges when there is no alternative', () => {
 const save = parseSave(null); save.upgrades.reroll = 2;
 const sim = new GameSimulation('mage', save, () => .5);
 const s = sim.state; s.level = 12; s.weaponLevel = 5; s.passives.power = 2; s.player.hp = 1;
 sim.gainXp(s.xpNext);
 expect(sim.rerollChoices()).toBe(true);
 expect(s.choices.map(c => c.id)).toEqual(expect.arrayContaining(['evolve','passive:vitality']));
 s.evolved = true; s.passives = {power:5,haste:5,vitality:5,speed:3};
 for (const id of HEROES.mage.skills) s.skills[id] = skillRankLimit(SKILLS[id]);
 expect(sim.rerollChoices()).toBe(false);
 expect(s.rerolls).toBe(1);
});

function stagedWave(hero: HeroId, at: number, playerX = 216) {
 const sim = new GameSimulation(hero, parseSave(null), () => .5);
 Object.assign(sim, {spawnTimer:999, attackTimer:999});
 const s = sim.state; s.elapsed = at - .02; s.nextBoss = at; sim.update(.02);
 Object.assign(s.player, {x:playerX, y:450});
 s.enemies.forEach((e,i) => Object.assign(e, {entryTarget:undefined, x:playerX + i * 12, y:260, timer:0}));
 return sim;
}

function soloVineCast(hero: HeroId, playerX = 216) {
 const sim = stagedWave(hero, 360, playerX);
 const s = sim.state, [ent] = s.enemies;
 sim.update(.02);
 expect(s.hazards.map(h => h.impactSound)).toEqual(['briarImpact', 'briarImpact']);
 s.hazards = [];
 Object.assign(ent, {phase:'chase', timer:0});
 return sim;
}

it.each(['warrior','archer','mage'] as const)('%s can evade the solo flower ent vines from the middle or edge', hero => {
 for (const x of [32,216,400]) {
  const sim = soloVineCast(hero,x), s = sim.state;
  sim.update(1/60);
  const wall = s.hazards.find(h => h.kind === 'vines')!;
  expect(wall.fired).toBe(false);
  const open = x < 216 ? 1 : -1;
  expect(Math.sign(wall.x - x)).toBe(-open);
  for(let i=0;i<180;i++) sim.update(1/60,{x:i>=30 && i<76 ? open : 0,y:0});
  expect(s.player.hp).toBe(s.player.maxHp);
 }
});

it('keeps vines with the flower ents at eight minutes and both wolves charging at four', () => {
 const wolves = stagedWave('warrior', 240);
 wolves.update(.02);
 expect(wolves.state.enemies.map(e => e.phase)).toEqual(['warn','warn']);
 expect(wolves.state.hazards).toHaveLength(0);
 const sim = stagedWave('warrior', 480), s = sim.state;
 const ents = s.enemies.filter(e => e.kind === 'briar');
 const attacks: [number, string][] = [];
 sim.onEnemyAttack = e => attacks.push([e.id, s.hazards.at(-1)!.kind]);
 for (let i = 0; i < 2; i++) {
  for (const ent of ents) Object.assign(ent, {phase:'chase', timer:0});
  sim.update(.02);
 }
 expect(attacks).toEqual([[ents[0].id,'slam'],[ents[1].id,'vines'],[ents[0].id,'vines'],[ents[1].id,'slam']]);
 expect(s.enemies.filter(e => e.kind === 'boss').every(e => e.phase === 'warn')).toBe(true);
});

it('vines warn before dealing a single hit, respect time stop, then expire', () => {
 const sim = soloVineCast('mage'), s=sim.state;
 sim.update(.02);
 const vine = s.hazards[0]; const hp=s.player.hp;
 s.player.x=vine.x; s.player.y=vine.y+FLOWER_VINES.halfHeight-2;
 s.timeStopRemaining=1;
 const delay=vine.delay;
 for(let i=0;i<50;i++) sim.update(.02);
 expect(vine.delay).toBe(delay);
 for(let i=0;i<40;i++) sim.update(.02);
 expect(s.player.hp).toBe(hp);
 for(let i=0;i<72;i++) sim.update(.02);
 expect(s.player.hp).toBeCloseTo(hp-vine.damage);
 expect(s.hazards).not.toContain(vine);
});
