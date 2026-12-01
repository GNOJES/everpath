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

function flowerRun(hero: HeroId, playerX = 216) {
 const sim = new GameSimulation(hero, parseSave(null), () => .5);
 Object.assign(sim, {spawnTimer:999, attackTimer:999});
 const s = sim.state; s.elapsed = 239.99; s.nextBoss = 240; sim.update(.02);
 Object.assign(s.player, {x:playerX, y:450});
 s.enemies.forEach((e,i) => Object.assign(e, {entryTarget:undefined, x:playerX + i * 95, y:330, timer:i * 1.45}));
 return sim;
}

it.each(['warrior','archer','mage'] as const)('%s can dodge the paired vines and charge from the middle or edge', hero => {
 for (const x of [32,216,400]) {
  const sim = flowerRun(hero,x), s = sim.state;
  sim.update(1/60);
  const wall = s.hazards.find(h => h.kind === 'vines')!;
  expect(wall.fired).toBe(false);
  const open = x < 216 ? 1 : -1;
  expect(Math.sign(wall.x - x)).toBe(-open);
  for(let i=0;i<210;i++) sim.update(1/60,{x:i>=30 && i<76 ? open : 0,y:0});
  expect(s.player.hp).toBe(s.player.maxHp);
 }
});

it('alternates chargers and reverts to a solo charge after one ent dies', () => {
 const sim = flowerRun('warrior'), s = sim.state;
 const [left,right] = s.enemies;
 s.player.invincible = 999;
 const chargers: number[] = [];
 for(let i=0;i<1000;i++){
  const phases = s.enemies.map(e => e.phase);
  sim.update(.02);
  s.enemies.forEach((e,j) => { if(e.phase === 'warn' && phases[j] !== 'warn') chargers.push(e.id); });
 }
 expect(chargers.slice(0,3)).toEqual([left.id,right.id,left.id]);
 right.hp=0; left.phase='chase'; left.timer=0; s.hazards=[];
 sim.update(.02);
 expect(left.phase).toBe('warn');
 expect(s.hazards).toHaveLength(0);
});

it('vines warn before dealing a single hit, respect time stop, then expire', () => {
 const sim = flowerRun('mage'), s=sim.state;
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
