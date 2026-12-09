import enemyBalance from '../data/balance/enemies.json';
import { BALANCE, CAMPAIGN } from './config';
import { clamp } from './math';
import type { EnemyKind } from './types';
export const openingProgress = (seconds: number) => clamp(seconds / 120, 0, 1);
// A continuous arrival rate avoids the old 65-second jumps in simultaneous spawns.
export function spawnInterval(seconds: number): number {
 if (seconds >= CAMPAIGN.finalAt) return CAMPAIGN.reinforcementInterval;
 const openingPace = 1 + .65 * (1 - openingProgress(seconds));
 const normal = Math.max(BALANCE.minSpawnInterval, 1 / (1 / BALANCE.spawnInterval + Math.max(0, seconds) * BALANCE.spawnRateRamp)) * openingPace;
 const approach = clamp((seconds - CAMPAIGN.approachAt) / (CAMPAIGN.finalAt - CAMPAIGN.approachAt), 0, 1);
 return normal / (1 - approach * 2 / 3);
}

// Regular kills grant less XP at the entrance, then more toward the end of the expedition.
export function regularXpScale(seconds: number): number {
 const early = clamp(seconds / 180, 0, 1);
 const late = clamp((seconds - 300) / 300, 0, 1);
 return 1.50 + (BALANCE.regularXpScale - 1.50) * early + .15 * late;
}

// HP and damage already include the growth up to the scheduled minute (challenge rank 0).
const openingWolf = { kind: 'boss', ...enemyBalance.waves.openingWolf } as const;
const pairedWolf = { kind: 'boss', ...enemyBalance.waves.pairedWolf } as const;
const loneEnt = { kind: 'briar', ...enemyBalance.waves.loneEnt } as const;
const lateWolf = { kind: 'boss', ...enemyBalance.waves.lateWolf } as const;
const lateEnt = { kind: 'briar', ...enemyBalance.waves.lateEnt } as const;
export const MIDDLE_BOSS_WAVES = [
 { at: 120, firstKillBonus: 0, enemies: [{ ...openingWolf, x: .5 }], title: '잿빛 늑대 그롬 등장' },
 { at: 240, firstKillBonus: .65, enemies: [{ ...pairedWolf, x: .25 }, { ...pairedWolf, x: .75 }], title: '잿빛 늑대 두 마리 등장' },
 { at: 360, firstKillBonus: 0, enemies: [{ ...loneEnt, x: .5 }], title: '꽃덩굴 정령 바르크 등장' },
 { at: 480, firstKillBonus: .8, enemies: [{ ...lateWolf, x: .17 }, { ...lateEnt, x: .39 }, { ...lateWolf, x: .61 }, { ...lateEnt, x: .83 }], title: '잿빛 늑대 둘과 꽃덩굴 정령 둘 등장' },
] as const;

// Give four simultaneous bosses longer openings after attacks.
export const MIXED_WAVE_RECOVERY = { wolf: .8, ent: 1.6 };

export const FOREST_ENCOUNTERS: { from: number; mix: [EnemyKind, number][] }[] = [
 { from: 0, mix: [['slime', 1]] },
 { from: 22, mix: [['slime', .78], ['goblin', .22]] },
 { from: 50, mix: [['slime', .63], ['goblin', .25], ['bat', .12]] },
 { from: 95, mix: [['slime', .51], ['goblin', .30], ['bat', .13], ['skeleton', .06]] },
 { from: 145, mix: [['slime', .36], ['goblin', .32], ['bat', .20], ['skeleton', .12]] },
 { from: 240, mix: [['goblin', .32], ['bat', .26], ['skeleton', .18], ['brute', .24]] },
 { from: 390, mix: [['goblin', .21], ['bat', .21], ['skeleton', .12], ['brute', .39], ['shaman', .07]] },
 { from: 510, mix: [['bat', .33], ['skeleton', .13], ['brute', .46], ['shaman', .08]] },
];
export function chooseEnemyKind(seconds: number, random: () => number): EnemyKind {
 const encounter = [...FOREST_ENCOUNTERS].reverse().find(e => seconds >= e.from) ?? FOREST_ENCOUNTERS[0]; let roll = random();
 for (const [kind, weight] of encounter.mix) { roll -= weight; if (roll <= 0) return kind; } return encounter.mix.at(-1)![0];
}

export const FOREST_PHASES = [
 { from: 0, name: '숲의 입구', hint: '이동과 무기 강화 · 떨어진 아이템은 접근해서 획득' },
 { from: 120, name: '가시의 오솔길', hint: '잿빛 늑대 그롬 등장 · 돌진 예고를 피하세요' },
 { from: 240, name: '갑주의 행진', hint: '잿빛 늑대 두 마리 등장 · 갑주병 출현' },
 { from: 360, name: '황혼의 포위', hint: '꽃덩굴 정령 바르크 등장 · 포격과 덩굴 예고를 피하세요' },
 { from: 480, name: '뿌리의 심장', hint: '잿빛 늑대 둘과 꽃덩굴 정령 둘 등장 · 10:00 모르바 출현' },
 { from: 600, name: '모르바의 결계', hint: '100초 안에 모르바를 처치하세요 · 소규모 증원' },
];
export const encounterPhase = (seconds: number) => [...FOREST_PHASES].reverse().find(p => seconds >= p.from) ?? FOREST_PHASES[0];
