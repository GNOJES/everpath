import { describe, it, expect } from 'vitest';
import { availableUpgrades, rollUpgrades } from '../src/game/progression';
import { createRun, GameSimulation } from '../src/game/simulation';
import { parseSave } from '../src/game/save';
import { HEROES } from '../src/game/config';

it.each([
 ['warrior', 'shield'], ['archer', 'windWard'], ['mage', 'frost'],
] as const)('locks all unlearned attacks for this %s expedition', (hero, utility) => {
 const save = parseSave(null);
 save.upgrades.reroll = 3;
 const sim = new GameSimulation(hero, save, () => .56);
 const run = sim.state;
 const attacks = HEROES[hero].skills.filter(id => id !== utility);
 const [first, second, third, ...remaining] = attacks;
 run.skills = { [first]: 2, [second]: 1, [third]: 1 };
 run.level = 3;
 sim.gainXp(run.xpNext);
 const fourth = remaining.find(id => run.choices.some(choice => choice.id === 'skill:' + id))!;
 expect(sim.chooseUpgrade('skill:' + fourth)).toBe(true);
 run.level = 8;
 const ids = () => availableUpgrades(run).map(option => option.id);
 const blockedIds = remaining.filter(id => id !== fourth);
 expect(blockedIds).toHaveLength(3);
 for (const id of blockedIds) expect(ids()).not.toContain('skill:' + id);
 expect(ids()).toEqual(expect.arrayContaining([first, second, third, fourth, utility].map(id => 'skill:' + id)));
 expect(ids()).toEqual(expect.arrayContaining(['weapon', 'passive:power']));
 sim.gainXp(run.xpNext);
 expect(sim.rerollChoices()).toBe(true);
 for (const blocked of blockedIds) expect(sim.chooseUpgrade('skill:' + blocked)).toBe(false);
 expect(run.choices).toHaveLength(3);
 const next = createRun(hero, save);
 next.level = 8;
 expect(availableUpgrades(next).filter(option => option.id.startsWith('skill:'))).toHaveLength(8);
});
describe('upgrade choices', () => {
 it('offers only the selected hero skills and unique choices', () => {
  const run = createRun('archer', parseSave(null)); const pool = availableUpgrades(run);
  expect(pool.some(x => x.id === 'skill:rain')).toBe(true); expect(pool.some(x => x.id === 'skill:chain')).toBe(false);
  const rolled = rollUpgrades(run, () => .1); expect(rolled).toHaveLength(3); expect(new Set(rolled.map(x => x.id)).size).toBe(3);
 });
 it('excludes capped upgrades and handles an empty pool', () => {
  const run = createRun('warrior', parseSave(null)); run.weaponLevel = 5; run.evolved = true; run.skills = { whirl: 4, blade: 4, shield: 3, bash: 4, lunge: 4 }; run.passives = { power: 5, haste: 5, vitality: 5, speed: 5 };
  expect(availableUpgrades(run)).toHaveLength(0);
  expect(rollUpgrades(run, () => 0).map(x => x.id)).toEqual(['reserve:gold', 'reserve:hp', 'reserve:speed']);
  run.skills.shield = 2;
  expect(rollUpgrades(run, () => 0).map(x => x.id)).toEqual(['skill:shield', 'reserve:gold', 'reserve:hp']);
 });
});

it.each([1, .29])('offers vitality through the regular pool at %s HP ratio', ratio => {
 const run = createRun('archer', parseSave(null));
 run.player.hp *= ratio;
 expect(availableUpgrades(run).some(option => option.id === 'passive:vitality')).toBe(true);
 expect(rollUpgrades(run, () => 0).map(option => option.id)).not.toContain('passive:vitality');
});

it.each(['warrior', 'archer', 'mage'] as const)('offers all eight %s skills from the first level-up', hero => {
 const run = createRun(hero, parseSave(null));
 run.level = 2;
 const options = availableUpgrades(run).filter(option => option.id.startsWith('skill:'));
 expect(options.map(option => option.id)).toEqual(HEROES[hero].skills.map(id => 'skill:' + id));
 expect(options).toHaveLength(8);
});

it('offers the same offensive skill at rank four and caps the shield at rank three', () => {
 const sim = new GameSimulation('warrior', parseSave(null), () => 0);
 const run = sim.state;
 run.skills = { whirl: 3, shield: 3 };
 const options = availableUpgrades(run);
 expect(options.find(option => option.id === 'skill:whirl')).toMatchObject({level:3, max:4});
 expect(options.some(option => option.id === 'skill:shield')).toBe(false);
 sim.gainXp(run.xpNext);
 expect(sim.chooseUpgrade('skill:whirl')).toBe(true);
 expect(run.skills.whirl).toBe(4);
 expect(run.weaponLevel).toBe(1);
 expect(availableUpgrades(run).some(option => option.id === 'skill:whirl')).toBe(false);
});

it('offers a fourth aura rank that describes only the movement debuff', () => {
 const run = createRun('mage', parseSave(null));
 run.skills.frost = 3;
 const option = availableUpgrades(run).find(upgrade => upgrade.id === 'skill:frost');
 expect(option).toMatchObject({ level: 3, max: 4 });
 expect(option?.description).toContain('70%');
 expect(option?.description).not.toMatch(/피해|발동 빈도/);
 run.skills.frost = 4;
 expect(availableUpgrades(run).some(upgrade => upgrade.id === 'skill:frost')).toBe(false);
});

it.each([[1, 2], [2, 2], [3, 10], [4, 15]])('gates weapon rank %i upgrade at expedition level %i', (rank, unlock) => {
 const run = createRun('warrior', parseSave(null));
 run.weaponLevel = rank;
 if (unlock > 2) {
  run.level = unlock - 1;
  expect(availableUpgrades(run).map(option => option.id)).not.toContain('weapon');
 }
 run.level = unlock;
 expect(availableUpgrades(run).map(option => option.id)).toContain('weapon');
});

it('keeps the first mastery, then rolls for additional attack masteries even with blessings available', () => {
 const s = createRun('warrior', parseSave(null));
 s.skills = { whirl: 3 };
 const hand = (roll: number) => rollUpgrades(s, () => roll).map(c => c.id);
 expect(hand(.99)).toContain('skill:whirl');
 s.skills = { whirl: 4, quake: 3, blade: 3, lunge: 3, shield: 3 };
 expect(hand(.099)).toContain('skill:lunge');
 expect(hand(.1).some(id => id.startsWith('skill:'))).toBe(false);
 s.act = 3;
 s.weaponLevel = 5;
 s.evolved = true;
 s.passives = { power: 5, speed: 3, haste: 5, vitality: 5 };
 const late = hand(.1);
 expect(new Set(late).size).toBe(3);
 expect(late.every(id => id.startsWith('blessing:'))).toBe(true);
 expect(hand(.099)).toContain('skill:lunge');
});
