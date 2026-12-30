import { attackTiming, blastParts, frostSlow, weaponDamage, weaponHaste, regularSkillRanks, weaponRanks, meteorAfterglow } from '../../src/game/combat-scaling.ts';

const number = n => Number(n.toFixed(3)).toString();
function chainHits(count, retention) {
 // Sum a geometric series. The number of struck enemies is bounded by the scenario.
 let total = 0;
 for (let i = 0; i < count; i++) total += retention ** i;
 return total;
}

function weaponRow(book, rules, rank, evolved, scenario) {
 const {hero, evolution, weapon} = book;
 const passiveRank = key => Math.max(scenario[key], evolved && evolution.passive === key ? evolution.requiredPassiveLevel : 0);
 const power = 1 + passiveRank('power') * rules.powerStep;
 const haste = 1 + passiveRank('haste') * rules.hasteStep;
 const first = weaponDamage(hero.weaponDamage, power, rank, evolved, rules);
 const cooldown = hero.cooldown / weaponHaste(haste, evolved, rules);
 let hits = 1, weight = 1;
 if (weapon.hitLimit) {
  hits = Math.min(scenario.targets, evolved ? Infinity : weapon.hitLimit[rank - 1]);
  weight = chainHits(hits,weapon.pierceScale);
 } else if (weapon.blockLimit) hits = weight = scenario.targets;
 const splits = evolved && 'retargetRange' in weapon;
 const damage = first * (splits ? 2 : weight);
 if (splits) return {label:'진화',damage,cooldown,dps:damage/cooldown,detail:`첫 명중 ${number(first)} · 후속 유도 ${number(first/3)} × 3발`};
 return {label:evolved?'진화':rank+'단계', damage, cooldown, dps:damage / cooldown, detail:`첫 명중 ${number(first)} · ${hits}명 명중`};
}

function skillRow(id, skill, rules, rank, power, haste, scenario, book) {
 const label = rank+'단계', ef = skill.effect;
 if (id === 'shield') return {label, damage:0, cooldown:ef.recharge[rank-1], dps:0, detail:'방패 파괴 후 재충전'};
 if (id === 'windWard') return {label, damage:0, cooldown:null, dps:0, detail:`적 탄환 감속 ${number(ef.slow[rank-1]*100)}% · 반경 ${ef.radius[rank-1]}`};
 if (id === 'frost') {
  const rates = [1,2,3].map(act => {
   const slow = frostSlow(ef,rank,act)*100;
   return `${act}막 ${number(slow)}%/${number(slow*ef.bossScale)}%`;
  });
  return {label, damage:0, cooldown:null, dps:0, detail:'일반 적/중간보스 감속 · '+rates.join(' · ')};
 }
 const {level, finalRank, damage:hit, cooldown} = attackTiming({...skill,damage:skill.damageMultiplier}, rank,power,haste,rules,book.hero.skillPower);
 let damage = hit, period = cooldown, detail = '단일 명중';
 const targets = scenario.targets;
 switch (id) {
  case 'twinCut':
   damage = hit * 2;
   detail = `한 대상에게 타격당 ${number(hit)} × 2회`;
   break;
  case 'pierce': {
   const bow = scenario.bow ?? 1, evolved = bow === 6;
   const hits = evolved ? targets : Math.min(targets,book.weapon.hitLimit[bow-1]);
   const timing = weaponRow(book,rules,Math.min(5,bow),evolved,scenario);
   return {label,damage:hit*hits,cooldown:timing.cooldown,dps:hit*hits/timing.cooldown,
    detail:`기본 화살 ${hits}명 × 추가 피해 ${number(hit)} · 빙결 ${ef.freeze[rank-1]}초 · 기본 공격 간격 기준`};
  }
  case 'forkShot': {
   const duration = ef.interval*ef.ticks;
   damage = hit*targets*ef.ticks;
   period = Math.max(duration,cooldown);
   detail = `접촉 ${number(hit)} × 최대 ${ef.ticks}회 · ${targets}명이 ${number(duration)}초간 시위에 닿는 경우 · 고정 거리 ${skill.radius}px`;
   break;
  }
  case 'fire':
   detail = `지속 피해 ${number(hit*ef.burnShare/ef.ticks)} × ${ef.ticks}회 + 폭발 ${number(hit*(1-ef.burnShare))}`;
   if (targets===1) period = Math.max(ef.ticks*ef.interval,cooldown);
   break;
  case 'duskSeal': {
   const hits = Math.min(targets, ef.targets[rank-1]);
   damage = hit * chainHits(hits,ef.retention[rank-1]);
   period = Math.max(cooldown,ef.interval*(hits-1));
   detail = `첫 피해 ${number(hit)} · 연속 처치로 ${hits}명 명중 가정`;
   break;
  }
  case 'multishot':
  case 'blade': {
   const shots = id === 'blade' ? level : skill.count + (level-1)*ef.countStep;
   const hits = id === 'blade' ? Math.min(targets,ef.pierceBase+level-1) : 1;
   const fired = scenario.fullVolley ? shots : 1;
   damage = hit * fired * (id === 'blade' ? chainHits(hits,ef.pierceScale) : 1);
   detail = `발당 첫 피해 ${number(hit)} · ${shots}발 중 ${fired}발 명중 · 발당 ${hits}명`;
   break;
  }
  case 'ricochet':
  case 'prism': {
   const hits = Math.min(targets,skill.count + level-1 + Number(id === 'ricochet' && finalRank));
   damage = hit * (id === 'ricochet' ? chainHits(hits,ef.damageRetention) : hits);
   detail = `첫 피해 ${number(hit)} · 서로 다른 ${hits}명`;
   break;
  }
  case 'meteor':
   damage = hit * targets;
   period = Math.max(cooldown,ef.waves * ef.interval + meteorAfterglow);
   detail = `낙하당 ${number(hit/ef.waves)} × ${ef.waves}회 · ${targets}명 · 이전 낙하 종료 후 재발동`;
   break;
  case 'blastArrow': {
   const duration = ef.duration[rank-1];
   const { impact, tick, ticks } = blastParts(hit, duration, ef);
   damage = (impact + tick*ticks)*targets;
   // Overlapping patches share one burn timer per enemy.
   const burnPerSecond = duration >= cooldown ? tick / ef.interval : tick*ticks/cooldown;
   return {label, damage, cooldown, dps:(impact/cooldown + burnPerSecond)*targets,
    detail:`폭발 ${number(impact)} + 장판 ${number(tick)} × ${ticks}회 · ${targets}명 체류 · 중첩 장판 1개분 DPS`};
  }
  case 'chain':
   detail = `반경 ${skill.radius}px 안의 한 대상`;
   break;
  case 'rain':
   damage = hit * targets;
   detail = `낙하당 ${number(hit / ef.waves)} × ${ef.waves}회 · ${number(ef.interval)}초 간격 · 범위 안 ${targets}명`;
   break;
  case 'bash':
   damage = hit * targets;
   detail = `대상당 최대 ${number(hit)} · 최대 체력의 ${number(ef.maxHpRatio*100)}% 이내 · ${targets}명 · DPS는 상한 적용 전`;
   break;
  case 'whirl':
   damage = hit * targets;
   period = Math.max(cooldown, ef.interval*2);
   detail = `대상당 ${number(hit*.3)} + ${number(hit*.3)} + ${number(hit*.4)} · ${ef.interval}초 간격 · ${targets}명 전타 명중`;
   break;
  case 'quake':
   damage = hit * targets;
   detail = `대상당 ${number(hit)} · 일반 적 기절 ${ef.stun}초 후 ${ef.duration}초간 ${number(ef.slow*100)}% 감속`;
   break;
  case 'lunge': case 'gravity': case 'runeCross':
   damage = hit * targets;
   detail = `대상당 ${number(hit)} · 범위 또는 경로 안 ${targets}명`;
   break;
 }
 return {label,damage,cooldown,dps:damage/period,detail};
}

export function previewRows(book, rules, ability, scenario) {
 if (ability === 'weapon') return Array.from({length:weaponRanks+1},(_,i)=>weaponRow(book,rules,Math.min(i+1,weaponRanks),i===weaponRanks,scenario));
 const skill = book.skills[ability];
 const count = ability === 'shield' ? skill.effect.recharge.length : (ability === 'frost' || ability === 'windWard') ? skill.effect.slow.length : regularSkillRanks+1;
 const power = book.hero.skillPower*(1+scenario.power*rules.powerStep), haste=1+scenario.haste*rules.hasteStep;
 return Array.from({length:count},(_,i)=>skillRow(ability,skill,rules,i+1,power,haste,scenario,book));
}
