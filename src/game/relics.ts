import type { BlessingId, PassiveId, RelicDefinition, RelicId, RelicModifiers, RunState } from './types';

export interface BlessingDefinition {
 id: BlessingId;
 requiresMastery?: PassiveId;
 name: string;
 subtitle: string;
 description: string;
 icon: string;
 color: string;
}

export const RELICS: RelicDefinition[] = [
 {
  id: 'campfire_ember',
  name: '모닥불의 잔불',
  subtitle: '회복 유물',
  description: '체력 45% 회복 · 최대 체력 +50',
  icon: 'ember',
  color: '#f29a58',
  category: 'recovery',
 },
 {
  id: 'moonwell_flask',
  name: '달샘 성수',
  subtitle: '회복 유물',
  description: '체력 35% 회복 · 보호막 +2',
  icon: 'flask',
  color: '#73d9f5',
  category: 'recovery',
 },
 {
  id: 'chronos_sand',
  name: '시간의 모래시계',
  subtitle: '보충 유물',
  description: '체력 20% 회복 · 시간 정지 +1회·지속 +0.5초 · 다시 뽑기 +2회',
  icon: 'watch',
  color: '#9ecbff',
  category: 'supply',
 },
 {
  id: 'expedition_pack',
  name: '원정대 보급낭',
  subtitle: '보충 유물',
  description: '체력 30% 회복 · 다시 뽑기 +3회 · 경험치 +10%',
  icon: 'pack',
  color: '#d9c273',
  category: 'supply',
 },
 {
  id: 'wolf_fang',
  name: '그롬의 송곳니',
  subtitle: '전투 유물',
  description: '체력 15% 회복 · 모든 공격 피해 +10%',
  icon: 'fang',
  color: '#f07167',
  category: 'combat',
 },
 {
  id: 'thorn_crest',
  name: '가시나무 문장',
  subtitle: '전투 유물',
  description: '체력 15% 회복 · 공격 가속 +10%p · 이동 +8%',
  icon: 'crest',
  color: '#82df8f',
  category: 'combat',
 },
 {
  id: 'giant_slayer',
  name: '거수 사냥꾼 인장',
  subtitle: '전투 유물',
  description: '체력 20% 회복 · 보스·엘리트 피해 +15%',
  icon: 'slayer',
  color: '#f4c065',
  category: 'combat',
 },
 {
  id: 'iron_ward',
  name: '철벽 수호석',
  subtitle: '전투 유물',
  description: '체력 25% 회복 · 받는 피해 -10% · 최대 체력 +25',
  icon: 'stone',
  color: '#9fb4d1',
  category: 'combat',
 },
 {
  id: 'gold_compass',
  name: '황금 나침반',
  subtitle: '전투 유물',
  description: '체력 20% 회복 · 골드 +35% · 경험치 +12%',
  icon: 'compass',
  color: '#f7d560',
  category: 'combat',
 },
];

export const BLESSINGS: BlessingDefinition[] = [
 {
  id: 'blessing:might',
  requiresMastery: 'power',
  name: '전투 축복 · 무력',
  subtitle: '소형 축복',
  description: '모든 공격 피해 +4%',
  icon: 'power',
  color: '#f28c6b',
 },
 {
  id: 'blessing:fervor',
  requiresMastery: 'haste',
  name: '전투 축복 · 신속',
  subtitle: '소형 축복',
  description: '공격 가속 +4%p',
  icon: 'haste',
  color: '#73d4ff',
 },
 {
  id: 'blessing:vital',
  requiresMastery: 'vitality',
  name: '생명 축복 · 활력',
  subtitle: '소형 축복',
  description: '최대 체력 +5 · 체력 8% 회복',
  icon: 'vitality',
  color: '#76e095',
 },
 {
  id: 'blessing:slayer',
  name: '토벌 축복 · 결전',
  subtitle: '소형 축복',
  description: '보스·엘리트 피해 +7%',
  icon: 'slayer',
  color: '#f4c66a',
 },
 {
  id: 'blessing:bulwark',
  name: '수호 축복 · 견고',
  subtitle: '소형 축복',
  description: '받는 피해 -3%',
  icon: 'shield',
  color: '#a3bad8',
 },
];

export function emptyRelicStats(): RelicModifiers {
 return {
  damageBonus: 0,
  hasteBonus: 0,
  speedBonus: 0,
  bossDamageBonus: 0,
  damageReduction: 0,
  goldBonus: 0,
  xpBonus: 0,
  magnetBonus: 0,
 };
}

const relicMap = new Map<RelicId, RelicDefinition>(RELICS.map(relic => [relic.id, relic]));
const blessingMap = new Map<BlessingId, BlessingDefinition>(BLESSINGS.map(item => [item.id, item]));

export function relicById(id: RelicId | string): RelicDefinition | undefined {
 return relicMap.get(id as RelicId);
}

export function blessingById(id: string): BlessingDefinition | undefined {
 return blessingMap.get(id as BlessingId);
}

function pickOne<T>(items: T[], rand: () => number): T | undefined {
 if (!items.length) return undefined;
 const raw = rand();
 const safe = Number.isFinite(raw) ? raw - Math.floor(raw) : 0;
 return items[Math.min(items.length - 1, Math.max(0, Math.floor(safe * items.length)))];
}

/**
 * Draws 3 distinct relics guaranteeing at least one sustain/supply relic and one combat relic.
 */
export function rollRelics(owned: RelicId[], rand: () => number): RelicDefinition[] {
 const ownedSet = new Set(owned);
 const pool = RELICS.filter(relic => !ownedSet.has(relic.id));
 const source = pool.length >= 3 ? pool : [...RELICS];
 const sustainPool = source.filter(relic => relic.category === 'recovery' || relic.category === 'supply');
 const combatPool = source.filter(relic => relic.category === 'combat');

 const chosen: RelicDefinition[] = [];
 const first = pickOne(sustainPool.length ? sustainPool : RELICS.filter(r => r.category !== 'combat'), rand);
 if (first) chosen.push(first);
 const second = pickOne(
  combatPool.filter(r => !chosen.some(c => c.id === r.id)).length
   ? combatPool.filter(r => !chosen.some(c => c.id === r.id))
   : RELICS.filter(r => r.category === 'combat' && !chosen.some(c => c.id === r.id)),
  rand,
 );
 if (second) chosen.push(second);

 const rest = source.filter(r => !chosen.some(c => c.id === r.id));
 const fallback = RELICS.filter(r => !chosen.some(c => c.id === r.id));
 const thirdPool = rest.length ? rest : fallback;
 const third = pickOne(thirdPool, rand);
 if (third) chosen.push(third);
 return chosen.slice(0, 3);
}

function healPercent(state: RunState, ratio: number) {
 const restore = Math.max(1, Math.round(state.player.maxHp * ratio));
 state.player.hp = Math.min(state.player.maxHp, state.player.hp + restore);
}

export function applyRelic(state: RunState, id: RelicId): RelicDefinition | undefined {
 const def = relicMap.get(id);
 if (!def) return undefined;
 if (!state.relics.includes(id)) state.relics.push(id);
 switch (id) {
  case 'campfire_ember':
   state.player.maxHp += 50;
   healPercent(state, 0.45);
   break;
  case 'moonwell_flask':
   healPercent(state, 0.35);
   state.player.shield = Math.min(3, state.player.shield + 2);
   break;
  case 'chronos_sand':
   healPercent(state, 0.2);
   state.timeStopCharges += 1;
   state.rerolls += 2;
   break;
  case 'expedition_pack':
   healPercent(state, 0.3);
   state.rerolls += 3;
   state.relicStats.xpBonus += 0.10;
   break;
  case 'wolf_fang':
   healPercent(state, 0.15);
   state.relicStats.damageBonus += 0.10;
   break;
  case 'thorn_crest':
   healPercent(state, 0.15);
   state.relicStats.hasteBonus += 0.10;
   state.relicStats.speedBonus += 0.08;
   break;
  case 'giant_slayer':
   healPercent(state, 0.2);
   state.relicStats.bossDamageBonus += 0.15;
   break;
  case 'iron_ward':
   state.player.maxHp += 25;
   healPercent(state, 0.25);
   state.relicStats.damageReduction = Math.min(0.45, state.relicStats.damageReduction + 0.10);
   break;
  case 'gold_compass':
   healPercent(state, 0.2);
   state.relicStats.goldBonus += 0.35;
   state.relicStats.xpBonus += 0.12;
   break;
 }
 return def;
}

export function applyBlessing(state: RunState, id: BlessingId): BlessingDefinition | undefined {
 const def = blessingMap.get(id);
 if (!def) return undefined;
 state.blessings[id] = (state.blessings[id] ?? 0) + 1;
 switch (id) {
  case 'blessing:might':
   state.relicStats.damageBonus += 0.04;
   break;
  case 'blessing:fervor':
   state.relicStats.hasteBonus += 0.04;
   break;
  case 'blessing:vital':
   state.player.maxHp += 5;
   healPercent(state, 0.08);
   break;
  case 'blessing:slayer':
   state.relicStats.bossDamageBonus += 0.07;
   break;
  case 'blessing:bulwark':
   state.relicStats.damageReduction = Math.min(0.45, state.relicStats.damageReduction + 0.03);
   break;
 }
 return def;
}
