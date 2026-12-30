import { blastParts, frostSlow } from '../game/combat-scaling';
import { BALANCE, BLAST_ARROW_AIM_RANGE, EVOLUTIONS, FROST_AURA, WIND_WARD, GRAVITY_WELL, HEROES, METEOR_SHOWER, PASSIVES, SHIELD_RECHARGE, SKILLS, warriorSweepAngle, skillRankLimit } from '../game/config';
import { effects } from '../game/hero-balance';
import { archerHitLimit, attackSkillStats, warriorBlockLimit } from '../game/skill-stats';
import type { GameSimulation } from '../game/simulation';
import type { HeroId, PassiveId, SkillId, Upgrade } from '../game/types';
import { escapeHtml } from './html';
import { skillIcon } from './skill-icons';

const number = (value: number) => Number(value.toFixed(2)).toString();
const percent = (value: number) => `${number(value * 100)}%`;
const seconds = (value: number) => `${number(value)}초`;

type Stat = { label: string; value: string };
const statText = (stat: Stat) => `${stat.label} ${stat.value}`;
function weaponStat(sim: GameSimulation, level: number, evolved: boolean): Stat {
 return { label: sim.state.hero === 'warrior' ? '적마다 피해' : '첫 명중 피해', value: number(sim.weaponDamageAt(level, evolved)) };
}

function primaryStats(sim: GameSimulation, id: SkillId, rank: number): Stat[] {
 if (id === 'shield') return [{ label: '재충전', value: seconds(SHIELD_RECHARGE[rank - 1]) }];
 if (id === 'windWard') return [{ label: '적 탄환 감속', value: percent(WIND_WARD.slow[rank - 1]) }, { label: '반경', value: number(WIND_WARD.radius[rank - 1]) }];
 if (id === 'frost') {
  const slow = frostSlow(FROST_AURA, rank, sim.state.act);
  return [{ label: '일반 적 감속', value: percent(slow) }, { label: '중간보스 감속', value: percent(slow * FROST_AURA.bossScale) }];
 }
 const { damage } = attackSkillStats(id, rank, sim.power, sim.haste);
 if (id === 'pierce') return [{label:'냉기 피해',value:'+'+number(damage)},{label:'빙결',value:seconds(effects.pierce.freeze[rank-1])}];
 if (id === 'forkShot') return [{label:'접촉 피해',value:number(damage)},{label:'최대 '+effects.forkShot.ticks+'회',value:number(damage*effects.forkShot.ticks)}];
 if (id === 'duskSeal') return [{label:'첫 피해',value:number(damage)},{label:'최대',value:effects.duskSeal.targets[rank-1]+'명'}];
 if (id === 'blastArrow') {
  const { impact, tick } = blastParts(damage, effects.blastArrow.duration[rank-1], effects.blastArrow);
  return [{ label: '폭발 피해', value: number(impact) }, { label: '장판 1회 피해', value: number(tick) }];
 }
 if (id === 'rain' || id === 'meteor') {
  const { waves } = id === 'rain' ? effects.rain : METEOR_SHOWER;
  return [{ label: '낙하당 피해', value: number(damage / waves) }, { label: `${waves}회 합계`, value: number(damage) }];
 }
 const labels: Partial<Record<SkillId, string>> = {
  whirl: '3타 합계', bash: '최대 피해', blade: '검기당 첫 피해', multishot: '화살당 피해', prism: '광선당 피해', ricochet: '첫 대상 피해',
  twinCut: '타격당 피해',
  sunder: '단일 피해', deadeye: '단일 피해', chain: '단일 피해', fire: '총 피해',
 };
 return [{ label: labels[id] ?? '적마다 피해', value: number(damage) }];
}

export function upgradeNumbers(sim: GameSimulation, choice: Upgrade): string {
 const { weaponLevel, evolved } = sim.state;
 let before: Stat[] = [], after: Stat[];
 if (choice.id === 'weapon' || choice.id === 'evolve') {
  before = [weaponStat(sim, weaponLevel, evolved)];
  after = [weaponStat(sim, weaponLevel + Number(choice.id === 'weapon'), choice.id === 'evolve')];
 } else if (choice.id.startsWith('skill:')) {
  const id = choice.id.slice(6) as SkillId;
  if (choice.level) before = primaryStats(sim, id, choice.level);
  after = primaryStats(sim, id, choice.level + 1);
 } else if (choice.id.startsWith('passive:')) {
  const id = choice.id.slice(8) as PassiveId;
  if (id === 'vitality') {
   const interval = BALANCE.vitalityInterval[choice.level];
   const period = choice.level ? `${BALANCE.vitalityInterval[choice.level - 1]} → ${interval}초` : `${interval}초`;
   return `최대·현재 체력 +${BALANCE.vitalityMaxHp[choice.level]} · ${period}마다 1 HP 회복`;
  }
  if (choice.level) before = passiveStats(id, choice.level);
  after = passiveStats(id, choice.level + 1);
 } else return '';
 return after.map(({ label, value }, i) => `${label} ${before[i] ? before[i].value + ' → ' : ''}${value}`).join(' · ');
}

function weaponValues(sim: GameSimulation) {
 const { hero, weaponLevel, evolved } = sim.state;
 const values = [statText(weaponStat(sim, weaponLevel, evolved)), `공격 간격 ${seconds(HEROES[hero].cooldown / sim.weaponHaste)}`, `사거리 ${number(sim.range)}`];
 if (hero === 'warrior') {
  values.push(`검격 각도 ${number(warriorSweepAngle(weaponLevel, evolved) * 360 / Math.PI)}°`, `검격당 최대 ${warriorBlockLimit(weaponLevel, evolved)}발 방어`);
  if (evolved) values.push('전방 검기 관통');
 } else if (hero === 'archer') values.push(evolved ? '관통 횟수 무제한' : `화살당 최대 ${archerHitLimit(weaponLevel, false)}명 명중`);
 else if (evolved) values.push(`파편당 피해 ${number(sim.damage / 3)} × 3발`, `단일 대상 전탄 명중 ${number(sim.damage * 2)}`);
 return values;
}

function extraSkillValues(sim: GameSimulation, id: SkillId, rank: number): string[] {
 const index = rank - 1;
 if (id === 'windWard') return ['상시'];
 if (id === 'shield') return [sim.state.player.shield ? '방패 활성' : '방패 없음'];
 if (id === 'frost') {
  return ['상시 · 피해 없음', `오라 반경 ${FROST_AURA.radius[index]}`];
 }
 const { level, damage, cooldown, radius } = attackSkillStats(id, rank, sim.power, sim.haste);
 const cfg = SKILLS[id];
 const interval = `재사용 ${seconds(cooldown)}`;
 switch (id) {
  case 'whirl': return [interval, `검격 거리 ${radius}`, `연속 3타 · ${effects.whirl.interval}초 간격`];
  case 'blade': return [interval, `검기 ${level}개`, `검기당 최대 ${effects.blade.pierceBase + level - 1}명 명중`];
  case 'bash': return [interval, `범위 ${radius}`, `밀어내는 거리 최대 ${effects.bash.knockback + (level - 1) * effects.bash.knockbackStep}`];
  case 'lunge': return [interval, `찌르기 거리 ${radius}`];
  case 'quake': return [interval, `강타 반경 ${radius}`, `기절 ${effects.quake.stun}초 후 ${percent(effects.quake.slow)} 감속`];
  case 'twinCut': return [interval, '동일 대상 2타', `사거리 ${radius}`];
  case 'forkShot': return [interval, `고정 거리 ${radius}px · ${seconds(effects.forkShot.interval)} 간격`];
  case 'duskSeal': return [interval, `사거리 ${radius} · 전이 ${effects.duskSeal.bounceRange}px`, `${seconds(effects.duskSeal.interval)}마다 직전 피해의 ${percent(effects.duskSeal.retention[index])}`];
  case 'sunder': return [interval, `사거리 ${radius}`];
  case 'multishot': return [interval, `화살 ${cfg.count + (level - 1) * effects.multishot.countStep}발`];
  case 'pierce': return ['기본 화살마다 적용', `중간보스 ${percent(effects.pierce.middleSlow)} · 막 보스 ${percent(effects.pierce.finalSlow)} 감속`];
  case 'rain': return [interval, `낙하 반경 ${number(radius)}`, `${seconds(effects.rain.interval)}마다 ${effects.rain.waves}회`];
  case 'ricochet': return [interval, `최대 ${cfg.count + index}명 명중`];
  case 'blastArrow': return [interval, `반경 ${radius} · ${seconds(effects.blastArrow.duration[index])} 지속`, `조준 거리 ${BLAST_ARROW_AIM_RANGE}`];
  case 'deadeye': return [interval, `사거리 ${radius}`];
  case 'chain': return [interval, `사거리 ${cfg.radius}`];
  case 'fire': return [interval, `사거리 ${radius}`, `${seconds(effects.fire.interval)}마다 ${number(damage*effects.fire.burnShare/effects.fire.ticks)} × ${effects.fire.ticks}회`, `폭발 ${number(damage*(1-effects.fire.burnShare))}`];
  case 'meteor': return [interval, `낙하 ${METEOR_SHOWER.waves}회`];
  case 'gravity': return [interval, `반경 ${GRAVITY_WELL.radius[index]}`, `중심 대상 거리 ${GRAVITY_WELL.minRange}~${GRAVITY_WELL.maxRange}`, `흡인 ${seconds(GRAVITY_WELL.pullDuration)}`];
  case 'prism': return [interval, `최대 ${cfg.count + level - 1}명 명중`, `사거리 ${radius}`];
  case 'runeCross': return [interval, `중심에서 각 방향 ${radius}`];
 }
}

function passiveStat(id: PassiveId, level: number): Stat {
 switch (id) {
  case 'power': return { label: '원정 공격 피해', value: '+' + percent(level * BALANCE.powerStep) };
  case 'haste': return { label: '원정 공격 가속', value: '+' + percent(level * BALANCE.hasteStep) };
  case 'speed': return { label: '기본 이동 속도 기준', value: '+' + percent(level * BALANCE.speedStep) };
  case 'vitality': return { label: '최대 체력', value: '+' + BALANCE.vitalityMaxHp.slice(0, level).reduce((total, hp) => total + hp, 0) };
 }
}

function passiveStats(id: PassiveId, level: number): Stat[] {
 const stats = [passiveStat(id, level)];
 if (id === 'speed') stats.push({ label: '회피율', value: percent(BALANCE.speedEvasion[level - 1]) });
 return stats;
}

export function weaponEvolutionHint(hero: HeroId) {
 const { passive, requiredPassiveLevel } = EVOLUTIONS[hero];
 return `${HEROES[hero].weapon} ${BALANCE.weaponMax}단계, ${PASSIVES[passive].name} ${requiredPassiveLevel}단계 이상`;
}

export function renderPauseSkills(sim: GameSimulation) {
 const { hero, skills, weaponLevel, evolved, passives } = sim.state;
 const { weapon, upgradeDescription, icon: weaponIcon } = HEROES[hero];
 const evolution = EVOLUTIONS[hero];
 const learned = [
  { name: evolved ? evolution.name : weapon, icon: weaponIcon, rank: evolved ? '진화' : `Lv.${weaponLevel} / ${BALANCE.weaponMax}`,
   description: evolved ? evolution.description : upgradeDescription, evolutionHint: evolved ? '' : weaponEvolutionHint(hero), values: weaponValues(sim) },
  ...HEROES[hero].skills.filter(id => skills[id] > 0).map(id => {
   const skill = SKILLS[id];
   return { ...skill, rank: `Lv.${skills[id]} / ${skillRankLimit(skill)}`, values: [...primaryStats(sim, id, skills[id]).map(statText), ...extraSkillValues(sim, id, skills[id])] };
  }),
  ...(Object.keys(PASSIVES) as PassiveId[]).filter(id => passives[id] > 0).map(id => ({
   ...PASSIVES[id], rank: `Lv.${passives[id]} / ${id === 'speed' ? BALANCE.speedMax : BALANCE.passiveMax}`,
   values: [...passiveStats(id, passives[id]).map(statText), ...(id === 'vitality' ? [`${BALANCE.vitalityInterval[passives[id] - 1]}초마다 1 HP 회복`] : [])],
  })),
 ];
 return `<ul class="pause-skills">${learned.map(skill => `<li><details name="pause-loadout">
  <summary>${skillIcon(skill.icon)}<span class="pause-skill-name"><strong>${escapeHtml(skill.name)}</strong><small>${skill.values[0]}</small></span><b>${skill.rank}</b><i aria-hidden="true"></i></summary>
  <div class="pause-skill-detail"><p>${escapeHtml(skill.description)}</p>${'evolutionHint' in skill && skill.evolutionHint ? `<p><strong>${escapeHtml(skill.evolutionHint)}</strong></p>` : ''}<ul class="pause-skill-values">${skill.values.map(value => `<li>${value}</li>`).join('')}</ul></div>
 </details></li>`).join('')}</ul>`;
}
