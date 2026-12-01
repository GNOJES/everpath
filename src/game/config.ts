import type { HeroConfig, HeroId, EnemyKind, SkillConfig, PermanentId, PassiveId } from './types';
export const DEFAULT_SFX_VOLUME = .7;
export const WORLD = { width: 432, height: 768, scrollSpeed: 42, enemyDrift: 2.8, playerRadius: 12, minY: 38, margin: 22, joystickRadius: 48, joystickDeadzone: 7, invincibility: .4, maxEnemies: 100, maxProjectiles: 180, maxEffects: 60, maxHazards: 12 };
export const BALANCE = { firstSpawn: 0, spawnInterval: .96, minSpawnInterval: .39, spawnRateRamp: .0032, initialXp: 16, xpGrowth: 1.18, xpIncrement: 4, weaponMax: 5, skillMax: 3, passiveMax: 5, speedMax: 3, permanentMax: 20, baseCost: 24, costGrowth: 1.5, powerStep: .15, hasteStep: .1, vitalityHeal: 120, speedStep: .18, weaponDamageStep: .13, weaponHasteStep: .08, weaponRangeStep: .06, weaponEvolutionDamage: 1.15, eliteAfter: 80, goldPerKill: 1, regularXpScale: 1.42, bossGold: 40, bossXp: 40, enemyHpGrowth: .0044, enemySpeedGrowth: .0008, maxEnemySpeedScale: 1.8, recoveryChoiceThreshold: .30, skillDamageStep: .4, skillHasteStep: .12, skillRadiusStep: 16 };
export const HEROES: Record<HeroId, HeroConfig> = {
 warrior: { id: 'warrior', name: '로완', title: 'THE VANGUARD', role: '전사', description: '새벽의 검으로 적을 밀고, 다가오는 탄환을 자동으로 쳐냅니다.', weapon: '새벽의 검', upgradeDescription: '좁은 전방을 베고 일반 적을 밀어냅니다. 근처에 적이 없어도 날아오는 탄환을 쳐냅니다.', icon: 'sword', color: '#efae35', hp: 285, speed: 168, weaponDamage: 17.8, skillPower: 5.2, cooldown: 1.1, range: 98, projectileSpeed: 320, skills: ['whirl', 'blade', 'shield', 'bash', 'lunge', 'quake', 'sunder'], bars: [5, 3, 3] },
 archer: { id: 'archer', name: '린', title: 'THE WAYFARER', role: '궁수', description: '빠르고 약한 화살로 거리를 유지합니다. 활을 강화하면 적을 관통합니다.', weapon: '바람의 활', upgradeDescription: '사거리 안의 가장 가까운 적에게 직선 화살 한 발을 쏩니다. 2단계부터 관통하며, 연속 명중할 때마다 피해가 6% 줄어듭니다.', icon: 'bow', color: '#f47153', hp: 235, speed: 190, weaponDamage: 9.6, skillPower: 6.0, cooldown: .78, range: 410, projectileSpeed: 390, skills: ['multishot', 'pierce', 'rain', 'snare', 'ricochet', 'blastArrow', 'deadeye'], bars: [2, 5, 4] },
 mage: { id: 'mage', name: '엘라', title: 'THE ARCANIST', role: '마법사', description: '유도탄으로 견제하고, 재사용 시간이 긴 강력한 주문으로 적을 제압합니다.', weapon: '별빛 지팡이', upgradeDescription: '가장 가까운 적 하나를 추적하는 마력탄을 발사합니다.', icon: 'staff', color: '#7583e8', hp: 190, speed: 177, weaponDamage: 17.6, skillPower: 7.4, cooldown: 1, range: 280, projectileSpeed: 350, skills: ['chain', 'fire', 'frost', 'meteor', 'gravity', 'prism', 'runeCross'], bars: [2, 3, 5] },
};
export const SHIELD_RECHARGE = [40, 30, 20] as const;
export const FROST_AURA = { radius: [110, 122, 134, 146], slow: [.4, .5, .6, .7] } as const;
export const METEOR_SHOWER = { interval: .5, waves: 3, afterglow: .22 };
export const GRAVITY_WELL = { minRange: 150, maxRange: 350, nearGuard: 120, radius: [80, 110, 140, 165] } as const;
export const SKILLS: Record<string, SkillConfig> = {
 whirl: { name: '휩쓸기', subtitle: 'WHIRLWIND', description: '가장 가까운 적을 향해 전방 부채꼴을 베어 여러 적에게 피해를 줍니다.', icon: 'whirl', color: '#dfc183', cooldown: 5, damage: 3.2, radius: 102, count: 1 },
 blade: { name: '검기 발사', subtitle: 'DAWNBLADE', description: '전방으로 관통 검기를 날립니다. 같은 검기에 연속 명중하면 뒤쪽 적이 받는 피해는 10%씩 줄어듭니다.', icon: 'sword', color: '#9fd9d0', cooldown: 4.4, damage: 1.95, radius: 12, count: 1 },
 shield: { name: '수호의 방패', subtitle: 'OAKHEART', description: '피격을 한 번 막는 방패를 두릅니다. 방패가 깨지면 재충전이 시작됩니다.', icon: 'shield', color: '#8ce6ff', cooldown: SHIELD_RECHARGE[0], damage: 0, radius: 32, count: 1 },
 multishot: { name: '다중 화살', subtitle: 'WIND VOLLEY', description: '가까운 적을 향해 부채꼴로 화살을 쏩니다. 화살 한 발은 적 하나에 명중합니다.', icon: 'volley', color: '#f4795f', cooldown: 2.6, damage: 2.0, radius: 7, count: 3 },
 pierce: { name: '관통 화살', subtitle: 'TRUEFLIGHT', description: '좁은 직선으로 강한 화살 한 발을 쏩니다. 경로의 모든 적을 같은 피해로 관통합니다.', icon: 'arrow', color: '#f1cc82', cooldown: 7.4, damage: 7.5, radius: 3, count: 1 },
 rain: { name: '화살비', subtitle: 'SKYFALL', description: '적이 모인 곳을 조준해 0.65초 뒤 작은 원 안에 화살비를 한 번 쏟습니다.', icon: 'rain', color: '#a5d7b5', cooldown: 3.75, damage: 4.2, radius: 34, radiusPerLevel: 16 / 3, count: 1 },
 chain: { name: '집중 낙뢰', subtitle: 'STORMTHREAD', description: '범위 안에서 가장 가까운 적 하나를 즉시 내리칩니다. 4단계에서 처치하면 다음 발동까지의 시간이 절반이 됩니다.', icon: 'bolt', color: '#a4c8f3', cooldown: 3.3, hastePerLevel: .28, damage: 9, radius: 360, count: 1 },
 fire: { name: '화염 낙인', subtitle: 'EMBERBLOOM', description: '범위 안의 가장 가까운 정예에게 즉시 큰 피해를 줍니다. 정예가 없으면 가장 가까운 적 하나를 맞힙니다.', icon: 'flame', color: '#f0a376', cooldown: 5.2, hastePerLevel: .24, damage: 16, radius: 350, count: 1 },
 bash: { name: '방패 밀치기', subtitle: 'SHIELD BASH', description: '전방의 적 여럿에게 피해를 줍니다. 살아남은 일반 적을 멀리 밀어냅니다.', icon: 'shield', color: '#ffb35a', cooldown: 6.3, damage: 1.3, radius: 86, count: 1 },
 snare: { name: '덫 화살', subtitle: 'SNARE', description: '화살이 맞은 땅에 일반 적을 느리게 하는 덫을 깝니다. 겹친 곳에서는 가장 강한 덫만 적용됩니다.', icon: 'bow', color: '#81bdaa', cooldown: 5.2, damage: 2.1, radius: 270, count: 1 },
 meteor: { name: '별똥별', subtitle: 'FALLING STAR', description: '1.5초 동안 0.5초마다 별똥별이 떨어집니다. 낙하할 때마다 화면 안의 모든 적이 피해를 받습니다.', icon: 'flame', color: '#fdba72', cooldown: 15, hastePerLevel: .20, damage: 3, radius: 0, count: METEOR_SHOWER.waves },
 frost: { name: '냉기 오라', subtitle: 'WINTERVEIL', description: '나를 따라다니는 오라 안의 적을 계속 느리게 합니다. 중간보스는 감속 효과의 절반을 받으며 최종 보스 모르바는 영향을 받지 않습니다.', icon: 'snow', color: '#a6dcd9', cooldown: 0, damage: 0, radius: FROST_AURA.radius[0], count: 0, maxRank: FROST_AURA.radius.length },
 lunge: { name: '새벽 찌르기', subtitle: 'DAWN THRUST', description: '범위 안에서 남은 체력이 가장 높은 적을 겨냥합니다. 찌르는 직선에 걸친 적 모두에게 피해를 줍니다.', icon: 'sword', color: '#ffda88', cooldown: 3.8, damage: 5.2, radius: 186, count: 1, unlockLevel: 4 },
 quake: { name: '지면 강타', subtitle: 'GROUND BREAK', description: '내 주변을 강타해 범위 피해를 줍니다. 살아남은 일반 적은 1.6초간 이동 속도가 48% 줄어듭니다.', icon: 'mountain', color: '#df9862', cooldown: 5.4, hastePerLevel: .3, damage: 4.5, radius: 126, count: 1, unlockLevel: 6 },
 sunder: { name: '갑주 가르기', subtitle: 'SUNDER', description: '범위 안에서 남은 체력이 가장 높은 적 하나를 골라 큰 피해를 줍니다.', icon: 'sword', color: '#f19a63', cooldown: 5.2, hastePerLevel: .4, damage: 19.4, radius: 200, count: 1, unlockLevel: 8 },
 ricochet: { name: '전격 화살', subtitle: 'CHAIN ARROW', description: '가까운 적에서 시작해 주변의 새로운 적에게 전기가 튕깁니다. 한 번 튕길 때마다 직전 피해의 90%를 줍니다.', icon: 'bolt', color: '#70d7ff', cooldown: 3.9, hastePerLevel: .3, damage: 3.6, radius: 310, count: 3, unlockLevel: 4 },
 blastArrow: { name: '폭발 화살', subtitle: 'BLAST ARROW', description: '화살이 맞으면 폭발하고 불 장판이 남습니다. 장판 안에서 0.5초마다 피해를 받으며 겹친 곳에서는 가장 강한 피해만 적용됩니다.', icon: 'flame', color: '#ffa970', cooldown: 6.0, hastePerLevel: .15, damage: 1.6, radius: 52, radiusPerLevel: 29, count: 1, unlockLevel: 6 },
 deadeye: { name: '매의 눈', subtitle: 'DEADEYE', description: '보스 → 정예 → 일반 적 순으로 한 명을 조준합니다. 같은 우선순위에서는 남은 체력이 가장 높은 적을 맞힙니다.', icon: 'compass', color: '#ffdf95', cooldown: 4.5, hastePerLevel: .42, damage: 15, radius: 370, count: 1, unlockLevel: 8 },
 gravity: { name: '중력장', subtitle: 'GRAVITY WELL', description: '일정 거리 안의 가장 먼 일반 적에 중력장을 엽니다. 주변에 작은 피해를 주고 일반 적을 중앙으로 끌어당깁니다.', icon: 'whirl', color: '#c0abff', cooldown: 4.8, damage: 1.5, radius: GRAVITY_WELL.radius[0], count: 1, unlockLevel: 4 },
 prism: { name: '프리즘 광선', subtitle: 'PRISM', description: '가까운 적 여러 명에게 광선을 하나씩 쏩니다. 각 광선은 별개의 적을 같은 피해로 맞힙니다.', icon: 'staff', color: '#b6f4f5', cooldown: 6.2, damage: 6.2, radius: 300, count: 3, unlockLevel: 6 },
 runeCross: { name: '십자 룬', subtitle: 'CROSS RUNE', description: '가장 가까운 적 위치에 십자형 룬을 폭발시킵니다. 가로·세로 줄에 있는 적 모두에게 피해를 줍니다.', icon: 'plus', color: '#f5beff', cooldown: 9, damage: 8.0, radius: 96, count: 1, unlockLevel: 8 },
};
export const ENEMIES: Record<EnemyKind, { hp: number; speed: number; damage: number; radius: number; xp: number; name: string }> = {
 slime: { hp: 21, speed: 27, damage: 9, radius: 13, xp: 2, name: '이끼 슬라임' },
 goblin: { hp: 28, speed: 49, damage: 12, radius: 12, xp: 3, name: '가시 고블린' },
 bat: { hp: 19, speed: 63, damage: 8, radius: 10, xp: 2, name: '황혼 박쥐' },
 skeleton: { hp: 32, speed: 29, damage: 13, radius: 12, xp: 4, name: '해골 궁수' },
 brute: { hp: 59, speed: 31, damage: 22, radius: 20, xp: 8, name: '가시 갑주병' },
 shaman: { hp: 33, speed: 26, damage: 16, radius: 13, xp: 6, name: '독안개 주술사' },
 warden: { hp: 12000, speed: 31, damage: 34, radius: 34, xp: 150, name: '모르바 · 뿌리의 군주' },
 boss: { hp: 820, speed: 34, damage: 25, radius: 29, xp: 40, name: '그롬 · 숲을 삼킨 자' },
 briar: { hp: 1700, speed: 26, damage: 22, radius: 27, xp: 50, name: '바르크 · 가시 포격수' },
};
export const PERMANENT: Record<PermanentId, { name: string; subtitle: string; icon: string; step: number; description: string }> = {
 attack: { name: '힘의 맹세', subtitle: 'MIGHT', icon: 'sword', step: .06, description: '공격력' }, hp: { name: '참나무 심장', subtitle: 'VITALITY', icon: 'heart', step: .06, description: '최대 체력' }, speed: { name: '바람의 걸음', subtitle: 'SWIFTNESS', icon: 'wind', step: .01, description: '이동속도' }, gold: { name: '황금의 축복', subtitle: 'FORTUNE', icon: 'coin', step: .025, description: '골드 획득량' },
 reroll: { name: '강화 다시 뽑기', subtitle: 'REROLL', icon: 'book', step: 0, description: '강화 다시 뽑기' },
 timeStop: { name: '시간의 회중시계', subtitle: 'TIME STOP', icon: 'watch', step: 0, description: '시간의 회중시계' },
};
export const PASSIVES: Record<PassiveId, { name: string; subtitle: string; icon: string; description: string }> = {
 power: { name: '강인한 일격', subtitle: 'MIGHT', icon: 'sword', description: '단계당 모든 공격 피해 +15%.' }, haste: { name: '신속한 손놀림', subtitle: 'HASTE', icon: 'wind', description: '단계당 공격 가속 +10%p. 기본 공격과 스킬을 더 자주 사용합니다.' }, vitality: { name: '생명의 뿌리', subtitle: 'VITALITY', icon: 'heart', description: `선택 즉시 잃은 체력을 최대 ${BALANCE.vitalityHeal} 회복합니다.` }, speed: { name: '가벼운 발걸음', subtitle: 'SWIFTNESS', icon: 'leaf', description: `단계당 기본 이동 속도 기준 +${Math.round(BALANCE.speedStep * 100)}%.` },
};

export const BOSS_PATTERN = { windup: 1.15, dashSpeed: 660, dashDuration: .25, recover: 1.6, chase: 3.2, slamRadius: 75, slamDelay: 1.35, slamDamage: 1.4 };
export const PAIRED_GRORM = { recover: 2.15, slamRadius: 60 };
export const FIRST_GRORM = { volleyRange: 150, volleySpeed: 205, volleyDamage: .72 };

export const CAMPAIGN = { finalAt: 600, approachAt: 585, arenaLimit: 100, reinforcementInterval: 4, maxReinforcements: 3, clearGold: 300, arenaHeal: .2, rankMax: 3 };
export const TIME_STOP = { maxCharges: 3, duration: 2, prices: [180, 320, 500] };
export const PICKUPS = { from: 180, healChance: .0028, maxHeals: 2, healFraction: .50, coinChance: .012, coinGold: 10, firstChestGold: 150, radius: 30 };
export const REROLL_PRICES = [1500, 3000, 5000] as const;
export const FLOWER_VINES = { offset: 72, halfWidth: 18, halfHeight: 72, delay: .95, duration: 1.1 };
export const permanentLimit = (id: PermanentId) => id === 'timeStop' ? TIME_STOP.maxCharges : id === 'reroll' ? REROLL_PRICES.length : BALANCE.permanentMax;
export const EVOLUTIONS = {
 warrior: { name: '여명의 성검', passive: 'power' as const, description: '검격 거리가 25%, 피해가 15% 증가합니다. 검격이 6° 넓어지고 탄환을 최대 4발 쳐냅니다.' },
 archer: { name: '폭풍의 활', passive: 'haste' as const, description: '화살 한 발로 최대 5명을 맞힙니다. 피해가 15%, 조준 거리가 25% 증가합니다.' },
 mage: { name: '천체의 지팡이', passive: 'power' as const, description: '유도탄으로 적 하나를 추적합니다. 피해가 15%, 조준 거리가 25% 증가합니다.' },
};
export const WARRIOR_PARRY = { cooldown: .65, lookahead: .2 };
export const BLAST_ARROW_AIM_RANGE = 310;
export const ARCHER_FIELDS = {
 duration: [3, 3.5, 4, 5], snareSlow: [.48, .58, .68, .8],
 snareRadius: 62, snareRadiusStep: 6, burnInterval: .5, burnDamageScale: .3,
} as const;
export const ATTACK_SKILL_UPGRADE = {
 rank: BALANCE.skillMax + 1, damage: 1.32, haste: 1.18,
 description: '3단계 대비 피해 +32%, 발동 빈도 +18%.',
};
export const skillRankLimit = (skill: SkillConfig) => skill.maxRank ?? (skill.damage > 0 ? ATTACK_SKILL_UPGRADE.rank : BALANCE.skillMax);
export const warriorSweepAngle = (level: number, evolved: boolean) =>
 (25 + (level - 1) * 2 + (evolved ? 3 : 0)) * Math.PI / 180;

export const isBoss = (kind: EnemyKind) => kind === 'boss' || kind === 'briar' || kind === 'warden';
