import { BALANCE, HEROES, PASSIVES, SKILLS, EVOLUTIONS, FROST_AURA, SHIELD_RECHARGE, ATTACK_SKILL_UPGRADE, skillRankLimit } from './config';
import { frostSlow } from './combat-scaling';
import { effects, cardDescriptions, describe } from './hero-balance';
import { BLESSINGS } from './relics';
import { archerHitLimit, warriorBlockLimit } from './skill-stats';
import type { RunState, Upgrade, PassiveId } from './types';
const attackSkillLimit = 4;
export const utilitySkills = new Set(['shield', 'windWard', 'frost']);
function learnedAttackCount(run: RunState): number {
 return HEROES[run.hero].skills.filter(id => !utilitySkills.has(id) && run.skills[id] > 0).length;
}
const reserveChoices: Upgrade[] = [
 { id: 'reserve:gold', name: '골드', subtitle: '', description: '원정 골드 +8', icon: 'coin', level: 0, max: 0, color: '#a36a28' },
 { id: 'reserve:hp', name: '최대 체력', subtitle: '', description: '이번 원정의 최대 체력 +4', icon: 'heart', level: 0, max: 0, color: '#ae4b56' },
 { id: 'reserve:speed', name: '이동 속도', subtitle: '', description: '이번 원정의 이동 속도 +3', icon: 'wind', level: 0, max: 0, color: '#53689d' },
];
const isFinalSkillRank = (option: Upgrade) => option.id.startsWith('skill:') && option.level === BALANCE.skillMax;

export function availableUpgrades(run: RunState): Upgrade[] {
 const hero = HEROES[run.hero], options: Upgrade[] = [];
 const evolution = EVOLUTIONS[run.hero];
 if (!run.evolved && run.level >= BALANCE.evolutionUnlockLevel && run.weaponLevel >= BALANCE.weaponMax && run.passives[evolution.passive] >= evolution.requiredPassiveLevel) options.push({ id: 'evolve', name: evolution.name, subtitle: 'WEAPON EVOLUTION', description: evolution.description, icon: hero.icon, level: 0, max: 1, color: hero.color });
 if (run.weaponLevel < BALANCE.weaponMax && run.level >= BALANCE.weaponUnlockLevels[run.weaponLevel]) {
  const next = run.weaponLevel + 1;
  const limit = run.hero === 'warrior' ? warriorBlockLimit(next, false) : archerHitLimit(next, false);
  const description = describe(hero.weaponLevelDescription, {limit});
  options.push({ id: 'weapon', name: hero.weapon, subtitle: 'WEAPON UPGRADE', description, icon: hero.icon, level: run.weaponLevel, max: BALANCE.weaponMax, color: hero.color });
 }
 const attacksFull = learnedAttackCount(run) >= attackSkillLimit;
 for (const id of hero.skills) {
  const skill = SKILLS[id], level = run.skills[id] ?? 0, max = skillRankLimit(skill);
  if (level >= max || (level === 0 && run.level < (skill.unlockLevel ?? 1))) continue;
  if (attacksFull && level === 0 && !utilitySkills.has(id)) continue;
  let description = skill.description;
  if (id === 'shield') {
   const recharge = level ? `${SHIELD_RECHARGE[level - 1]} → ${SHIELD_RECHARGE[level]}` : SHIELD_RECHARGE[0];
   description = describe(cardDescriptions.shield, {recharge});
  } else if (id === 'frost') {
   const slow = frostSlow(FROST_AURA, level + 1, run.act) * 100;
   const radius = level ? `${FROST_AURA.radius[level - 1]} → ${FROST_AURA.radius[level]}` : FROST_AURA.radius[0];
   description = describe(cardDescriptions.frost, {radius, slow: Number(slow.toFixed(2)), bossSlow: Number((slow * FROST_AURA.bossScale).toFixed(2))});
  } else if (!skill.damageByRank && skill.damage > 0 && level === BALANCE.skillMax) {
   description = ATTACK_SKILL_UPGRADE.description;
   if (id === 'ricochet') description += ` 최대 명중 대상 ${skill.count + level - 1} → ${skill.count + level}명.`;
   if (id === 'blastArrow') description += ` 불 장판 ${effects.blastArrow.duration[level - 1]} → ${effects.blastArrow.duration[level]}초.`;
   if (id === 'gravity') description += ` 중력장 반경 ${effects.gravity.radius[level - 1]} → ${effects.gravity.radius[level]}.`;
  }
  options.push({ id: `skill:${id}`, ...skill, level, max, description });
 }
 for (const id of Object.keys(PASSIVES) as PassiveId[]) {
  const max = id === 'speed' ? BALANCE.speedMax : BALANCE.passiveMax;
  const passive = PASSIVES[id], level = run.passives[id];
  if (level < max && (level > 0 || run.level >= (passive.unlockLevel ?? 1))) options.push({ id: `passive:${id}`, ...passive, level, max, color: '#c7c2a0' });
 }
 if (run.act > 1 && options.filter(o => !isFinalSkillRank(o)).length < 3) {
  for (const blessing of BLESSINGS) {
   if (blessing.requiresMastery && run.passives[blessing.requiresMastery] < BALANCE.passiveMax) continue;
   const level = run.blessings?.[blessing.id] ?? 0;
   options.push({ ...blessing, level, max: 99 });
  }
 }
 return options;
}
export function rollUpgrades(run: RunState, random: () => number, previous: Upgrade[] = []): Upgrade[] {
 const pool = availableUpgrades(run), result: Upgrade[] = [];
 const evolution = pool.findIndex(option => option.id === 'evolve'); if (evolution >= 0) result.push(...pool.splice(evolution, 1));
 const previousIds = new Set(previous.map(option => option.id));
 const repeats = pool.filter(option => previousIds.has(option.id));
 const fresh = pool.filter(option => !previousIds.has(option.id));
 const regular = fresh.filter(option => !isFinalSkillRank(option) && !option.id.startsWith('blessing:'));
 const blessings = fresh.filter(option => option.id.startsWith('blessing:'));
 const finalRanks = fresh.filter(isFinalSkillRank);
 // A first mastery stays reliable. Later ones compete with normal growth and blessings.
 const hasMaster = Object.keys(run.skills).some(id => !utilitySkills.has(id) && run.skills[id] === ATTACK_SKILL_UPGRADE.rank);
 const priority = finalRanks.length && (!hasMaster || random() < BALANCE.extraMasteryChance);
 const featured = priority ? finalRanks[run.level % finalRanks.length] : finalRanks.find(o => utilitySkills.has(o.id.slice(6)));
 if (featured) result.push(featured);
 for (const candidates of [regular, blessings, finalRanks.filter(option => option !== featured), repeats]) {
  while (result.length < 3 && candidates.length) result.push(...candidates.splice(Math.min(candidates.length - 1, Math.floor(random() * candidates.length)), 1));
 }
 return [...result, ...reserveChoices].slice(0, 3);
}
