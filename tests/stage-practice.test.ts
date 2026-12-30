import { expect, it } from 'vitest';
import { relicById } from '../src/game/relics';
import { parseSave } from '../src/game/save';
import { StagePractice } from '../src/game/stage-practice';
import { WORLD_NODES } from '../src/game/world-map';

for (const hero of ['warrior', 'archer', 'mage'] as const) {
 it.each(WORLD_NODES.filter(node => node.act > 1))(`${hero} starts $id after sequential upgrades and relics`, node => {
  const save = parseSave(null);
  save.upgrades.reroll = 1;
  const sim = new StagePractice(hero, save, 0, node);
  const s = sim.state;
  expect(sim.rerollChoices()).toBe(true);
  expect(sim.chooseUpgrade('invalid')).toBe(false);
  for (let level = 2; level <= 26; level++) {
   expect(s.level).toBe(level);
   expect(s.choices).toHaveLength(3);
   expect(s.status).toBe('upgrade');
   const ids = s.choices.map(choice => choice.id);
   if (level < 20) expect(ids).not.toContain('evolve');
   if (level < 10 && s.weaponLevel >= 3 || level < 15 && s.weaponLevel >= 4) expect(ids).not.toContain('weapon');
   expect(sim.chooseUpgrade(ids.includes('weapon') ? 'weapon' : ids[0])).toBe(true);
  }
  expect(s.rerolls).toBe(0);
  const targetLevel = node.act === 2 ? 26 : 33;
  for (let act = 2; act <= node.act; act++) {
   expect(s.act).toBe(act);
   expect(s.level).toBe(act === 2 ? 26 : 33);
   expect(s.status).toBe('relic');
   expect(s.relicChoices).toHaveLength(3);
   if (act === 2 && hero === 'mage') s.relicChoices[0] = relicById('gold_compass')!;
   const relic = s.relicChoices[0];
   expect(sim.chooseRelic(relic.id)).toBe(true);
   if (act === 2 && node.act === 3) {
    for (let level = 27; level <= 33; level++) {
     expect(s.status).toBe('upgrade');
     expect(s.level).toBe(level);
     expect(s.relics).toEqual([relic.id]);
     expect(s.choices).toHaveLength(3);
     expect(sim.chooseUpgrade(s.choices[0].id)).toBe(true);
    }
   }
  }
  expect(s.actNode).toBe(node.id);
  expect(s.status).toBe('running');
  expect(s.level).toBe(targetLevel);
  expect(s.xp).toBe(0);
  expect(s.elapsed).toBe(0);
  expect(s.actElapsed).toBe(0);
  expect(s.relics).toHaveLength(node.act - 1);
  if (hero === 'mage') {
   sim.gainXp(100);
   expect(s.xp).toBeCloseTo(s.relics.includes('expedition_pack') ? 122 : 112);
  }
  sim.gainXp(s.xpNext);
  expect(sim.chooseUpgrade(s.choices[0].id)).toBe(true);
  expect(s.status).toBe('running');
  expect(s.level).toBe(targetLevel + 1);
  expect(s.actNode).toBe(node.id);
 });
}
