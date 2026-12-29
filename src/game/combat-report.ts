import type { DamageCause, Enemy, SkillId, WorldNodeId } from './types';

export type AttackId = 'weapon' | SkillId;
export type HitCause = DamageCause | 'unknown';
export type Attacker = Pick<Enemy, 'kind' | 'bossTitle'>;
export interface AttackRecord { damage: number; kills: number; learnedAt: number }
export interface CombatReport {
 seconds: number;
 partial: boolean;
 attacks: Partial<Record<AttackId, AttackRecord>>;
 taken: Partial<Record<HitCause, { damage: number; hits: number }>>;
 recent: { node: WorldNodeId; at: number; cause: HitCause; damage: number; attacker?: Attacker }[];
}

export function startReport(partial = false): CombatReport {
 return { seconds: 0, partial, attacks: { weapon: { damage: 0, kills: 0, learnedAt: 0 } }, taken: {}, recent: [] };
}
export function learnAttack(report: CombatReport, id: AttackId) {
 return report.attacks[id] ??= { damage: 0, kills: 0, learnedAt: report.seconds };
}
export function recordAttack(report: CombatReport, id: AttackId, damage: number, killed: boolean) {
 const row = learnAttack(report, id);
 row.damage += damage;
 if (killed) row.kills++;
}
export function actualDps(report: CombatReport, row: AttackRecord) {
 const duration = report.seconds - row.learnedAt;
 return duration > 0 ? row.damage / duration : 0;
}
export function attackerOf(enemy: Attacker): Attacker {
 return enemy.bossTitle ? { kind: enemy.kind, bossTitle: enemy.bossTitle } : { kind: enemy.kind };
}
export function recordHurt(report: CombatReport, node: WorldNodeId, at: number, cause: HitCause, damage: number, attacker?: Attacker) {
 const row = report.taken[cause] ??= { damage: 0, hits: 0 };
 row.damage += damage;
 row.hits++;
 report.recent.unshift({ node, at, cause, damage, ...(attacker && { attacker: attackerOf(attacker) }) });
 if (report.recent.length > 3) report.recent.pop();
}
