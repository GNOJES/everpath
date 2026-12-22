import type { BiomeTheme, BossStyle, EnemyKind, WorldNodeId } from './types';

export interface MiddleBossWaveSpec {
 at: number;
 bossGold?: number;
 enemies: Array<{ kind: 'boss' | 'briar'; style: BossStyle; title: string; hp: number; damage: number; gold: number; speedScale?: number }>;
}

export interface WorldNode {
 id: WorldNodeId;
 act: 1 | 2 | 3;
 name: string;
 shortName: string;
 theme: BiomeTheme;
 duration: number;
 summary: string;
 bossName: string;
 bossStyle: BossStyle;
 finalHpScale: number;
 finalDamageScale: number;
 accent: string;
 tierOffset: number;
 branches: WorldNodeId[];
 x: number;
 y: number;
}

const laterActDuration = 360;

export const WORLD_NODES: WorldNode[] = [
 {
  id: 'forest_1',
  act: 1,
  name: '1막 · 푸른 숲',
  shortName: '푸른 숲',
  theme: 'forest',
  duration: 600,
  summary: '고대의 숲 · 10:00 모르바',
  bossName: '모르바',
  bossStyle: 'hydra',
  finalHpScale: 1,
  finalDamageScale: 1,
  accent: '#7cd984',
  tierOffset: 0,
  branches: ['swamp_2', 'canyon_2'],
  x: 0.5,
  y: 0.86,
 },
 {
  id: 'swamp_2',
  act: 2,
  name: '2막 · 안개 늪지',
  shortName: '안개 늪지',
  theme: 'swamp',
  duration: laterActDuration,
  summary: '독방울과 도약 · 06:00 말라크',
  bossName: '역병 군주 말라크',
  bossStyle: 'malak',
  finalHpScale: 1.55,
  finalDamageScale: 1.38,
  accent: '#7fd6b8',
  tierOffset: 0,
  branches: ['ruins_3', 'citadel_3'],
  x: 0.27,
  y: 0.5,
 },
 {
  id: 'canyon_2',
  act: 2,
  name: '2막 · 가시 협곡',
  shortName: '가시 협곡',
  theme: 'canyon',
  duration: laterActDuration,
  summary: '돌진과 포위 · 06:00 크라그',
  bossName: '바위 비룡 크라그',
  bossStyle: 'krag',
  finalHpScale: 1.62,
  finalDamageScale: 1.42,
  accent: '#ee9b5c',
  tierOffset: 0.04,
  branches: ['citadel_3', 'caldera_3'],
  x: 0.73,
  y: 0.5,
 },
 {
  id: 'ruins_3',
  act: 3,
  name: '3막 · 달빛 유적',
  shortName: '달빛 유적',
  theme: 'ruins',
  duration: laterActDuration,
  summary: '부채꼴 사격 · 06:00 니크스',
  bossName: '월식 군주 니크스',
  bossStyle: 'nyx',
  finalHpScale: 2.35,
  finalDamageScale: 1.78,
  accent: '#90a6ff',
  tierOffset: 0,
  branches: [],
  x: 0.2,
  y: 0.14,
 },
 {
  id: 'citadel_3',
  act: 3,
  name: '3막 · 심연 뿌리 성채',
  shortName: '뿌리 성채',
  theme: 'citadel',
  duration: laterActDuration,
  summary: '뿌리와 포자 · 06:00 태초 모르바',
  bossName: '태초의 심장 모르바',
  bossStyle: 'heart',
  finalHpScale: 2.45,
  finalDamageScale: 1.82,
  accent: '#d088f2',
  tierOffset: 0.04,
  branches: [],
  x: 0.5,
  y: 0.14,
 },
 {
  id: 'caldera_3',
  act: 3,
  name: '3막 · 잿빛 화염 제단',
  shortName: '화염 제단',
  theme: 'caldera',
  duration: laterActDuration,
  summary: '돌진과 연쇄 폭발 · 06:00 이그니스',
  bossName: '잿빛 군주 이그니스',
  bossStyle: 'ignis',
  finalHpScale: 2.55,
  finalDamageScale: 1.88,
  accent: '#ff7b5f',
  tierOffset: 0.07,
  branches: [],
  x: 0.8,
  y: 0.14,
 },
];

export const WORLD_MAP_EDGES: ReadonlyArray<[WorldNodeId, WorldNodeId]> = WORLD_NODES.flatMap(node =>
 node.branches.map(target => [node.id, target] as [WorldNodeId, WorldNodeId]),
);

const nodeMap = new Map<WorldNodeId, WorldNode>(WORLD_NODES.map(node => [node.id, node]));

export function worldNodeById(id: WorldNodeId | string | undefined): WorldNode {
 return nodeMap.get((id ?? 'forest_1') as WorldNodeId) ?? WORLD_NODES[0];
}

export function branchNodesFor(id: WorldNodeId | string): WorldNode[] {
 return worldNodeById(id).branches.map(target => worldNodeById(target));
}

export function edgeKey(from: WorldNodeId, to: WorldNodeId): string {
 return `${from}->${to}`;
}

export function routeKey(route: ReadonlyArray<WorldNodeId>): string {
 return route.join('>');
}

export interface ActScale {
 hp: number;
 damage: number;
 speed: number;
 xp: number;
 spawnInterval: number;
}

/**
 * Computes enemy combat scaling relative to unit base config (`enemies.json`).
 * Act 1 uses the untouched simulation formula (`spawnEnemy`), returning neutral 1.0 factors here.
 * Act 2 (0-2m) seamlessly bridges Act 1 500s-600s pacing (hp ~3.2->3.65, dmg ~1.83->2.0),
 * then ramps sharply from 2:00 to 6:00. Act 3 continues from late Act 2 through 6:00.
 */
export function actEnemyScale(act: 1 | 2 | 3, actElapsed: number, nodeId?: WorldNodeId): ActScale {
 if (act === 1) return { hp: 1, damage: 1, speed: 1, xp: 1, spawnInterval: 0.39 };
 const offset = nodeId ? worldNodeById(nodeId).tierOffset : 0;
 const t = Math.max(0, actElapsed);
 const bridge = Math.min(1, t / 120);
 const ramp = Math.min(1, Math.max(0, t - 120) / (laterActDuration - 120));
 if (act === 2) {
  return {
   hp: 3.2 + bridge * 0.45 + ramp * (2.15 + offset * 4),
   damage: 1.83 + bridge * 0.17 + ramp * (0.75 + offset * 2),
   speed: 1.4 + bridge * 0.08 + ramp * 0.16,
   // Keep Act 3 entry near the previous level with fewer high-XP brutes.
   xp: (1.65 + ramp * 0.45) * 1.38,
   spawnInterval: Math.max(0.28, 0.42 - bridge * 0.04 - ramp * 0.09),
  };
 }
 return {
  hp: 5.45 + bridge * 0.65 + ramp * (2.6 + offset * 5),
  damage: 2.65 + bridge * 0.2 + ramp * (0.85 + offset * 2.5),
  speed: 1.6 + bridge * 0.06 + ramp * 0.14,
  xp: (2.15 + ramp * 0.65) * 1.38,
  spawnInterval: Math.max(0.23, 0.33 - bridge * 0.03 - ramp * 0.07),
 };
}

/**
 * Returns synthetic Act 1 equivalent elapsed seconds for base wave unit weights in Acts 2 and 3.
 */
export function actWaveTime(act: 1 | 2 | 3, actElapsed: number): number {
 if (act === 1) return actElapsed;
 if (act === 2) return 380 + (Math.min(laterActDuration, Math.max(0, actElapsed)) / laterActDuration) * 205;
 return 470 + (Math.min(laterActDuration, Math.max(0, actElapsed)) / laterActDuration) * 125;
}

export function chooseActEnemyKind(nodeId: WorldNodeId, actElapsed: number, rand: () => number): EnemyKind {
 const r = rand();
 if (nodeId === 'swamp_2') {
  return r < .35 ? 'bat' : r < .65 ? 'goblin' : r < .85 ? 'brute' : r < .95 ? 'skeleton' : 'shaman';
 }
 if (nodeId === 'canyon_2') {
  return r < .4 ? 'goblin' : r < .7 ? 'bat' : r < .9 ? 'brute' : 'skeleton';
 }
 if (nodeId === 'ruins_3') {
  return r < .32 ? 'bat' : r < .57 ? 'goblin' : r < .73 ? 'skeleton' : r < .94 ? 'brute' : 'shaman';
 }
 if (nodeId === 'caldera_3') {
  return r < .38 ? 'goblin' : r < .62 ? 'bat' : r < .8 ? 'brute' : r < .95 ? 'skeleton' : 'shaman';
 }
 return r < .3 ? 'goblin' : r < .52 ? 'brute' : r < .83 ? 'bat' : r < .94 ? 'skeleton' : 'shaman';
}

export function chooseReinforcement(node: WorldNodeId, roll: number): EnemyKind {
 if (node === 'swamp_2') return roll < .6 ? 'bat' : 'goblin';
 if (node === 'canyon_2') return roll < .65 ? 'goblin' : 'skeleton';
 if (node === 'ruins_3') return roll < .7 ? 'bat' : 'skeleton';
 if (node === 'citadel_3') return roll < .7 ? 'goblin' : 'skeleton';
 if (node === 'caldera_3') return roll < .6 ? 'goblin' : 'bat';
 return roll < .55 ? 'goblin' : 'bat';
}

export function actMiddleBossSchedule(nodeId: WorldNodeId): MiddleBossWaveSpec[] {
 if (nodeId === 'forest_1') return [];
 if (nodeId === 'swamp_2') {
  return [
   { at: 120, enemies: [{ kind: 'boss', style: 'spider', title: '독안개 거미', hp: 2950, damage: 42, gold: 180 }] },
   {
    at: 240,
    enemies: [
     { kind: 'briar', style: 'gator', title: '늪지 악어', hp: 5100, damage: 46, gold: 210 },
     { kind: 'boss', style: 'spider', title: '독안개 거미', hp: 3100, damage: 44, gold: 180 },
    ],
   },
  ];
 }
 if (nodeId === 'canyon_2') {
  return [
   { at: 120, enemies: [{ kind: 'boss', style: 'scorpion', title: '협곡 전갈', hp: 3150, damage: 45, gold: 190, speedScale: 1.06 }] },
   {
    at: 240,
    enemies: [
     { kind: 'boss', style: 'scorpion', title: '협곡 전갈', hp: 3250, damage: 46, gold: 190, speedScale: 1.08 },
     { kind: 'briar', style: 'golem', title: '절벽 골렘', hp: 5300, damage: 48, gold: 220 },
    ],
   },
  ];
 }
 const [front, support] = nodeId === 'ruins_3'
  ? [{ style: 'guardian', title: '달빛 수정기사' }, { style: 'specter', title: '월식의 망령' }] as const
  : nodeId === 'caldera_3'
   ? [{ style: 'hound', title: '지옥 사냥개' }, { style: 'molten', title: '용암 거인' }] as const
   : [{ style: 'blossom', title: '가시 포식화' }, { style: 'treant', title: '타락한 거목' }] as const;
 return [
  {
   at: 120,
   enemies: [
    { kind: 'boss', ...front, hp: 4650, damage: 56, gold: 230, speedScale: 1.08 },
    { kind: 'briar', ...support, hp: 6400, damage: 56, gold: 240 },
   ],
  },
  {
   at: 240,
   enemies: [
    { kind: 'briar', ...support, hp: 7400, damage: 60, gold: 260 },
    { kind: 'boss', ...front, hp: 5200, damage: 58, gold: 240, speedScale: 1.1 },
   ],
  },
 ];
}

// The road, navigation bounds and destination signs all use field coordinates.
export const CROSSROAD_TIME = 2.6;
export const CROSSROAD_HOLD_SECONDS = 2;
export const CROSSROAD_TRAVEL = 1.8;
export const CROSSROAD_HUB = { x: 216, y: 440 };
export function crossroadArrival(lock: number) {
 // Let the boss fall before the camera catches up with the junction.
 const t = Math.max(0, Math.min(1, 1 - lock / CROSSROAD_TRAVEL));
 return t * t * (3 - 2 * t);
}

export const CROSSROAD_BRIDGE_Y = 528;
export function crossroadLane(y: number, theme?: BiomeTheme) {
 if (theme === 'swamp') {
  const fromBridge = Math.max(CROSSROAD_BRIDGE_Y - y, y - CROSSROAD_BRIDGE_Y - 112, 0);
  if (fromBridge < 64) return { offset: 0, half: 64 + fromBridge*36/64 };
 }
 const t = Math.max(0, Math.min(1, (CROSSROAD_HUB.y - y) / 370));
 const split = t * t * (3 - 2 * t);
 return { offset: 120 * split, half: 100 - 39 * Math.sqrt(split) };
}

export function crossroadPads() {
 return {
  left: { x: 96, y: 70, halfWidth: 62, halfHeight: 32 },
  right: { x: 336, y: 70, halfWidth: 62, halfHeight: 32 },
  back: { x: 216, y: 712, halfWidth: 100, halfHeight: 34 },
 };
}
