import type { Attacker, CombatReport } from './combat-report';
// Retained only to round-trip older saves and backup files.
export type BattleMusic = 1 | 2 | 3;
export type HeroId = 'warrior' | 'archer' | 'mage';
export type EnemyKind = 'slime' | 'goblin' | 'bat' | 'skeleton' | 'brute' | 'shaman' | 'boss' | 'briar' | 'warden';
export type PermanentId = 'attack' | 'hp' | 'speed' | 'gold' | 'timeStop' | 'reroll';
export type PassiveId = 'power' | 'haste' | 'vitality' | 'speed';
export interface Vec { x: number; y: number }
export type BiomeTheme = 'forest' | 'swamp' | 'canyon' | 'ruins' | 'citadel' | 'caldera';
export type BossStyle = import('./regional-bosses').RegionalBoss | 'wolf' | 'boar' | 'ent' | 'dragon' | 'hydra' | 'necromancer';
export type WorldNodeId = 'forest_1' | 'swamp_2' | 'canyon_2' | 'ruins_3' | 'citadel_3' | 'caldera_3';
export type RelicId = 'campfire_ember' | 'moonwell_flask' | 'chronos_sand' | 'expedition_pack' | 'wolf_fang' | 'thorn_crest' | 'giant_slayer' | 'iron_ward' | 'gold_compass';
export type BlessingId = 'blessing:might' | 'blessing:fervor' | 'blessing:vital' | 'blessing:slayer' | 'blessing:bulwark';
export interface RelicModifiers { damageBonus: number; hasteBonus: number; speedBonus: number; bossDamageBonus: number; damageReduction: number; goldBonus: number; xpBonus: number; magnetBonus: number }
export interface RelicDefinition { id: RelicId; name: string; subtitle: string; description: string; icon: string; color: string; category: 'recovery' | 'supply' | 'combat' }
export interface RunCheckpoint { report?: CombatReport;
 previewRewards?: Partial<Record<'unlocked' | 'revive' | 'heal' | 'reroll', true>>;
 runId: string; hero: HeroId; rank: number; act: 2 | 3; actNode: WorldNodeId; route: WorldNodeId[]; elapsed: number;
 playerHp: number; playerMaxHp: number; playerShield: number; level: number; xp: number; xpNext: number;
 weaponLevel: number; evolved: boolean; skills: Record<string, number>; passives: Record<PassiveId, number>;
 relics: RelicId[]; blessings: Partial<Record<BlessingId, number>>; relicStats: RelicModifiers;
 rerolls: number; timeStopCharges: number; kills: number; spawned: number; escaped: number; bosses: number; gold: number; goldRaw: number; finalBossName?: string;
}
export interface SaveData { playtestGoldGranted?: true; version: 1; progressionEconomy: 2; gold: number; history: RunResult[]; invested: number; upgradePayments?: Record<PermanentId, number[]>; clears: Record<HeroId, number>; challengeUnlocked: number; upgrades: Record<PermanentId, number>; bestTime: number; bestKills: number; totalRuns: number; lastHero: HeroId; settings: { music: number; sfx: number; bgm?: BattleMusic }; settledRuns: string[]; checkpoint?: RunCheckpoint; exploredNodes?: WorldNodeId[]; exploredEdges?: string[]; clearedRoutes?: string[] }
export interface CombatRecord { spawned: number; killed: number; missed: number; escaped: number; withdrawn: number; remaining: number; killRate: number; missRate: number }
export interface RunResult { report?: CombatReport; runId: string; hero: HeroId; time: number; level: number; kills: number; bosses: number; gold: number; cleared?: boolean; outcome?: 'victory' | 'defeat' | 'abandoned'; rank?: number; combat?: CombatRecord; act?: number; nodeId?: WorldNodeId; route?: WorldNodeId[]; finalBoss?: string; worldCleared?: boolean }
export interface Upgrade { id: string; name: string; subtitle: string; description: string; icon: string; level: number; max: number; color: string }
export interface Player extends Vec { hp: number; maxHp: number; speed: number; invincible: number; shield: number; facing: number }
export interface Enemy extends Vec { id: number; kind: EnemyKind; hp: number; maxHp: number; speed: number; damage: number; radius: number; elite: boolean; timer: number; phase: 'chase' | 'warn' | 'dash' | 'recover'; aim: Vec; hitFlash: number; seed: number; entryTarget?: Vec; paired?: boolean; flowerSupport?: boolean; middleWave?: number; reinforcement?: boolean; rootPillar?: boolean; assault?: boolean; wardenAttack?: number; chilledUntil?: number; contactGuardUntil?: number; brand?: {elapsed:number; ticks:number; damage:number}; stunnedUntil?: number; slowedUntil?: number; regionalMove?: import('./regional-enemies').RegionalMove; gravityPull?: { from: Vec; to: Vec; elapsed: number }; bossCast?: import('./regional-bosses').BossCast; bossStyle?: BossStyle; bossTitle?: string }
export type SkillShot = 'blade' | 'volley' | 'blast' | 'ricochet' | 'deadeye';
export type SkillId = 'twinCut' | 'forkShot' | 'duskSeal' | 'whirl' | 'blade' | 'shield' | 'bash' | 'lunge' | 'quake' | 'sunder'
 | 'multishot' | 'pierce' | 'rain' | 'windWard' | 'ricochet' | 'blastArrow' | 'deadeye'
 | 'chain' | 'fire' | 'frost' | 'meteor' | 'gravity' | 'prism' | 'runeCross';
export type CombatSound = SkillId | 'moonPluck' | 'chestLand' | 'emberBurst' | 'emberFuse' | 'brandBurst' | 'sealJump' | 'sealEnd' | 'whirlReturn' | 'whirlFinish' | 'shieldBlock' | 'rainImpact' | 'ricochetImpact' | 'blastImpact' | 'meteorImpact' | 'timeStop' | 'chestPickup'
 | 'coinPickup' | 'healPickup' | 'evolve' | 'shamanCast' | 'shamanImpact'
 | 'grormWarn' | 'grormVolley' | 'grormDash' | 'grormSlam' | 'grormDefeat'
 | 'venomSpit' | 'scorpionDash' | 'enemyBow' | 'briarDefeat' | 'wardenDiagonal' | 'briarWarn' | 'briarImpact' | 'wardenRoots' | 'wardenAim' | 'wardenFan' | 'wardenRing' | 'wardenSlam' | 'defeat' | 'victory';
export type SkillEffect = 'soul' | 'sealEnd' | 'twinCut' | 'duskSeal' | 'whirl' | 'shieldRaise' | 'shieldBreak' | 'bash' | 'bashImpact' | 'lance' | 'quake' | 'sunder' | 'ricochet' | 'ricochetImpact' | 'blast' | 'deadeye' | 'gravity' | 'prism' | 'runeCross' | 'evolve' | 'orbSplit' | 'parrySpark' | 'shotImpact';
export interface MeteorShower { elapsed: number; waves: number; damage: number }
export type FieldShot = { kind: 'burn'; radius: number; duration: number };
export interface Projectile extends Vec { attacker?: Attacker; id: number; vx: number; vy: number; radius: number; damage: number; life: number; kind: 'arrow' | 'magic' | 'blade' | 'enemy'; pierce: number; hit: Set<number>; target?: number; evolution?: 'blade' | 'arrow' | 'orb' | 'shard'; scatterTime?: number; pierceScale?: number; chill?: {damage:number; duration:number}; critical?: boolean; skillShot?: SkillShot; field?: FieldShot; sprite?: 'enemy-arrow' | 'venom' | 'grorm-orb' | 'warden-thorn' }
export type GroundField = { kind: 'burn'; x: number; groundY: number; radius: number; remaining: number; damage: number };
export interface Effect extends Vec { id: number; kind: SkillEffect | 'slash' | 'crystal' | 'ring' | 'fire' | 'lightning' | 'hit' | 'death' | 'boss-death' | 'chestPickup' | 'heal' | 'text'; color: number; life: number; duration: number; radius: number; angle: number; halfAngle?: number; cut?: 1 | 2 | 3; x2?: number; y2?: number; text?: string; bossMinute?: 2 | 4 | 6 | 8 | 10 }
export interface Hazard extends Vec { attacker?: Attacker; id: number; radius: number; delay: number; life: number; damage: number; owner: 'enemy' | 'player'; kind: 'rain' | 'slam' | 'vines' | 'poison'; hitPlayer?: boolean; horizontal?: boolean; fired: boolean; windup?: number; impactSound?: CombatSound; wavesLeft?: number; formation?: 'diagonal' }
export interface Pickup { toss?: { from: number; progress: number }; x: number; groundY: number; kind: 'coin' | 'heal' | 'chest'; gold: number }
export type DamageCause = 'contact' | 'projectile' | 'ground' | 'charge' | 'slam';
export type StrikeFeedback = 'sword' | 'parry' | 'arrow' | 'pierce' | 'magic';
export type CombatFeedback =
 | { kind: 'shove'; enemy: Enemy; from: Vec; to: Vec }
 | { kind: 'enemyDefeat'; enemy: Enemy }
 | { kind: 'hurt'; cause: DamageCause; source: Vec; amount: number }
 | { kind: 'strike'; style: StrikeFeedback; at: Vec; angle: number; secondary?: boolean }
 | { kind: 'enemyHit'; enemy: Enemy; angle: number; heavy: boolean }
 | { kind: 'firstChest'; pickup: Pickup }
 | { kind: 'chest'; pickup: Pickup }
 | { kind: 'chestCollected'; pickup: Pickup; amount: number };
export interface RunState {
 moonString?: { anchor: Vec; elapsed: number; damage: number; soundAt: number; nextHit: Map<number,number> };
 runId: string; hero: HeroId; status: 'running' | 'paused' | 'upgrade' | 'crossroad' | 'relic' | 'gameover' | 'victory'; elapsed: number; rank: number; evolved: boolean; finalSpawned: boolean; rerolls: number; timeStopCharges: number; timeStopRemaining: number; pickups: Pickup[]; scroll: number; player: Player; enemies: Enemy[]; projectiles: Projectile[]; effects: Effect[]; hazards: Hazard[]; groundFields: GroundField[]; meteorShower?: MeteorShower; level: number; xp: number; xpNext: number; kills: number; spawned: number; escaped: number; withdrawn: number; bosses: number; gold: number; weaponLevel: number; skills: Record<string, number>; passives: Record<PassiveId, number>; choices: Upgrade[]; nextBoss: number; act: 1 | 2 | 3; actNode: WorldNodeId; actElapsed: number; actDuration: number; route: WorldNodeId[]; relics: RelicId[]; relicChoices: RelicDefinition[]; blessings: Partial<Record<BlessingId, number>>; relicStats: RelicModifiers; crossroadLock: number; crossroadChoice?: WorldNodeId | 'return'; crossroadProgress: number; finalBossName?: string; singleAct?: boolean }
export interface HeroConfig { weaponLevelDescription: string; approach: string; id: HeroId; name: string; title: string; role: string; description: string; weapon: string; upgradeDescription: string; icon: string; color: string; hp: number; speed: number; weaponDamage: number; skillPower: number; cooldown: number; range: number; projectileSpeed: number; skills: SkillId[]; bars: [number, number, number] }
export interface SkillConfig { damageByRank?:number[]; cooldownByRank?:number[]; name: string; subtitle: string; description: string; icon: string; color: string; cooldown: number; damage: number; radius: number; count: number; damagePerLevel?: number; radiusPerLevel?: number; unlockLevel?: number; maxRank?: number }
