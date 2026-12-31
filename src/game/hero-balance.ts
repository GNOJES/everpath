import warrior from '../data/balance/warrior.json';
import archer from '../data/balance/archer.json';
import mage from '../data/balance/mage.json';
import shared from '../data/balance/growth.json';
import type { HeroConfig, HeroId, SkillId, SkillConfig, PassiveId } from './types';

const { passives, ...growth } = shared;
export { growth };
const books = { warrior, archer, mage };
const rawSkills = { ...warrior.skills, ...archer.skills, ...mage.skills } satisfies Record<SkillId, object>;
export const weaponRules = { warrior: warrior.weapon, archer: archer.weapon, mage: mage.weapon };
export const effects = {
 whirl: warrior.skills.whirl.effect, blade: warrior.skills.blade.effect, bash: warrior.skills.bash.effect,
 shield: warrior.skills.shield.effect, lunge: warrior.skills.lunge.effect, quake: warrior.skills.quake.effect,
 multishot: archer.skills.multishot.effect, pierce: archer.skills.pierce.effect, rain: archer.skills.rain.effect,
 windWard: archer.skills.windWard.effect, ricochet: archer.skills.ricochet.effect, blastArrow: archer.skills.blastArrow.effect,
 frost: mage.skills.frost.effect, fire: mage.skills.fire.effect, duskSeal: mage.skills.duskSeal.effect, forkShot: archer.skills.forkShot.effect, meteor: mage.skills.meteor.effect,
 gravity: mage.skills.gravity.effect, runeCross: mage.skills.runeCross.effect,
};

const pct = (fraction: number) => Number((100 * fraction).toFixed(3));
const descriptions: Partial<Record<SkillId, Record<string, number>>> = {
 bash: { cap: pct(effects.bash.maxHpRatio) },
 forkShot: { duration: effects.forkShot.interval * effects.forkShot.ticks, interval: effects.forkShot.interval },
 fire: { duration: Number((effects.fire.ticks * effects.fire.interval).toFixed(3)) },
 blade: { loss: pct(1 - effects.blade.pierceScale) }, rain: { interval: effects.rain.interval, waves: effects.rain.waves, duration: Number((effects.rain.interval * effects.rain.waves).toFixed(3)) },
 whirl: { interval: effects.whirl.interval },
 quake: { stun: effects.quake.stun, slow: pct(effects.quake.slow), duration: effects.quake.duration },
 ricochet: { retained: pct(effects.ricochet.damageRetention) }, blastArrow: { interval: effects.blastArrow.interval },
 meteor: { duration: Number((effects.meteor.waves * effects.meteor.interval).toFixed(3)), interval: effects.meteor.interval },
 chain: { range: mage.skills.chain.radius }, frost: { bossPercent: pct(effects.frost.bossScale) },
};
export function describe(text: string, values: Record<string, number | string> = {}) {
 return text.replace(/\{(\w+)\}/g, (_, key: string) => {
  if (!Object.hasOwn(values, key)) throw new Error(`설명에 정의되지 않은 치환값 {${key}}: ${text}`);
  return String(values[key]);
 });
}
function hero(id: HeroId): HeroConfig {
 const { hero: data, skills } = books[id];
 const [power, speed, range] = data.bars;
 return { ...data, id, bars: [power, speed, range], skills: Object.keys(skills) as SkillId[],
  upgradeDescription: describe(data.upgradeDescription, { loss: pct(1 - archer.weapon.pierceScale) }) };
}
export const HEROES = { warrior: hero('warrior'), archer: hero('archer'), mage: hero('mage') };
export const EVOLUTIONS = Object.fromEntries(Object.entries(books).map(([id, book]) => [id, {
 ...book.evolution, description: describe(book.evolution.description, {
  range: pct(growth.weaponEvolutionRange - 1), damage: pct(growth.weaponEvolutionDamage - 1),
  block: warrior.weapon.evolvedBlockLimit,
 }),
}])) as Record<HeroId, {name: string; passive: PassiveId; requiredPassiveLevel: number; description: string}>;

// The game keeps its established SkillConfig API. Special abilities derive their
// base values from their rank tables so authors only edit each number once.
export const SKILLS: Record<string, SkillConfig> = Object.fromEntries(
 (Object.keys(rawSkills) as SkillId[]).map(id => {
  const row = rawSkills[id];
  const skill: SkillConfig = {
   ...row, description: describe(row.description, descriptions[id]),
   damage: 'damageByRank' in row ? row.damageByRank[0] : 'damageMultiplier' in row ? row.damageMultiplier : 0,
   cooldown: 'cooldownByRank' in row ? row.cooldownByRank[0] : 'cooldown' in row ? row.cooldown : id === 'shield' ? effects.shield.recharge[0] : 0,
   radius: 'radius' in row ? row.radius : id === 'frost' ? effects.frost.radius[0] : id === 'gravity' ? effects.gravity.radius[0] : 0,
   count: 'count' in row ? row.count : id === 'meteor' ? effects.meteor.waves : id === 'frost' ? 0 : 1,
  };
  if ('damageByRank' in row && !('cooldown' in row)) skill.radiusPerLevel = 0;
  if (id === 'frost') skill.maxRank = effects.frost.radius.length;
  if (id === 'windWard') skill.maxRank = effects.windWard.radius.length;
  return [id, skill];
 }),
);

export const cardDescriptions = { shield: warrior.skills.shield.cardDescription, frost: mage.skills.frost.cardDescription };
export const PASSIVES: Record<keyof typeof passives, (typeof passives)[keyof typeof passives] & { unlockLevel?: number }> = {
 power: { ...passives.power, description: describe(passives.power.description, {bonus: pct(growth.powerStep)}) },
 haste: { ...passives.haste, description: describe(passives.haste.description, {bonus: pct(growth.hasteStep)}) },
 speed: { ...passives.speed, description: describe(passives.speed.description, {bonus: pct(growth.speedStep), evasion: growth.speedEvasion.map(pct).join("% / ") }) },
 vitality: passives.vitality,
};
