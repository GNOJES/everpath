import type { CombatReport, HitCause } from './combat-report';
import { ENEMIES, DEFAULT_SFX_VOLUME, BALANCE, HEROES, PERMANENT, REROLL_PRICES, TIME_STOP, permanentLimit } from './config';
import { clamp } from './math';
import { edgeKey, routeKey, WORLD_NODES } from './world-map';
import type { SaveData, PermanentId, RunResult, RunCheckpoint, WorldNodeId, RelicId, BlessingId } from './types';
import { RECOVERY_KEY, SAVE_KEY, SaveReadError, selectSave, serializeSave } from './save-recovery';
export { SAVE_KEY, RECOVERY_KEY } from './save-recovery';
const validNodeIds = new Set<string>(WORLD_NODES.map(n => n.id));
const isWorldNodeId = (v: unknown): v is WorldNodeId => typeof v === 'string' && validNodeIds.has(v);
const permanentKeys = Object.keys(PERMANENT) as PermanentId[];
const emptyUpgrades = (): SaveData['upgrades'] => ({ attack: 0, hp: 0, speed: 0, gold: 0, timeStop: 0, reroll: 0 });
type UpgradePayments = NonNullable<SaveData['upgradePayments']>;
type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;
const number = (value: unknown, max = 1e9, decimal = false) => typeof value === 'number' && Number.isFinite(value) ? (decimal ? clamp(value, 0, max) : Math.floor(clamp(value, 0, max))) : 0;
const causes: HitCause[] = ['contact', 'charge', 'ground', 'slam', 'projectile', 'unknown'];
const validAmount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= Number.MAX_SAFE_INTEGER;
function cleanReport(raw: unknown, hero: RunResult['hero']): CombatReport | undefined {
 if (!raw || typeof raw !== 'object') return;
 const { seconds, partial, attacks, taken, recent } = raw as CombatReport;
 if (!validAmount(seconds) || typeof partial !== 'boolean' || !attacks?.weapon || !taken || typeof taken !== 'object' || Array.isArray(taken)) return;
 const out: CombatReport = { seconds, partial, attacks: {}, taken: {}, recent: [] };
 for (const id of ['weapon', ...HEROES[hero].skills] as const) {
  const row = attacks[id];
  if (!row) continue;
  const { damage, kills, learnedAt } = row;
  if (!validAmount(damage) || !validAmount(kills) || !Number.isInteger(kills) || !validAmount(learnedAt) || learnedAt > seconds) return;
  out.attacks[id] = { damage, kills, learnedAt };
 }
 for (const cause of causes) {
  const row = taken[cause];
  if (!row) continue;
  const { damage, hits } = row;
  if (!validAmount(damage) || !validAmount(hits) || !Number.isInteger(hits)) return;
  out.taken[cause] = { damage, hits };
 }
 if (!Array.isArray(recent) || recent.length > 3) return;
 for (const hit of recent) {
  if (!hit || !isWorldNodeId(hit.node) || !validAmount(hit.at) || !validAmount(hit.damage) || !causes.includes(hit.cause)) return;
  const { node, at, damage, cause, attacker } = hit;
  const item: CombatReport['recent'][number] = { node, at, damage, cause };
  if (attacker) {
   if (typeof attacker.kind !== 'string' || !Object.hasOwn(ENEMIES, attacker.kind)) return;
   item.attacker = { kind: attacker.kind };
   if (typeof attacker.bossTitle === 'string' && attacker.bossTitle.length < 60) item.attacker.bossTitle = attacker.bossTitle;
  }
  out.recent.push(item);
 }
 return out;
}
function cleanResult(value: unknown): RunResult | undefined {
 if (!value || typeof value !== 'object') return;
 const r = value as Record<string, unknown>;
 if (typeof r.runId !== 'string' || !r.runId.length || r.runId.length >= 160 || typeof r.hero !== 'string' || !Object.hasOwn(HEROES, r.hero) || typeof r.time !== 'number' || !Number.isFinite(r.time) || r.time < 0) return;
 const result: RunResult = { runId: r.runId, hero: r.hero as RunResult['hero'], time: number(r.time, 1e8, true), level: number(r.level, 10000), kills: number(r.kills), bosses: number(r.bosses), gold: number(r.gold), cleared: r.cleared === true, outcome: r.outcome === 'victory' || r.outcome === 'defeat' || r.outcome === 'abandoned' ? r.outcome : undefined, rank: number(r.rank, 3) };
 const report = cleanReport(r.report, result.hero);
 if (report) result.report = report;
 if (r.act === 1 || r.act === 2 || r.act === 3) result.act = r.act;
 if (isWorldNodeId(r.nodeId)) result.nodeId = r.nodeId;
 if (Array.isArray(r.route) && r.route.every(isWorldNodeId)) result.route = [...r.route];
 if (typeof r.finalBoss === 'string' && r.finalBoss.length && r.finalBoss.length < 60) result.finalBoss = r.finalBoss;
 if (r.worldCleared === true) result.worldCleared = true;
 if (r.combat && typeof r.combat === 'object') {
  const c = r.combat as Record<string, unknown>, keys = ['spawned', 'killed', 'missed', 'escaped', 'withdrawn', 'remaining'] as const;
  if (keys.every(k => typeof c[k] === 'number' && Number.isSafeInteger(c[k]) && (c[k] as number) >= 0 && (c[k] as number) <= 1e9)) {
   const values = Object.fromEntries(keys.map(k => [k, c[k]])) as unknown as NonNullable<RunResult['combat']>;
   if (values.killed === result.kills && values.spawned === values.killed + values.missed && values.missed === values.escaped + values.withdrawn + values.remaining) result.combat = { ...values, killRate: values.spawned ? values.killed / values.spawned * 100 : 0, missRate: values.spawned ? values.missed / values.spawned * 100 : 0 };
  }
 }
 return result;
}
function cleanCheckpoint(value: unknown): RunCheckpoint | undefined {
 if (!value || typeof value !== 'object') return;
 const cp = value as Record<string, unknown>;
 if (typeof cp.runId !== 'string' || !cp.runId.length || cp.runId.length >= 160) return;
 if (typeof cp.hero !== 'string' || !Object.hasOwn(HEROES, cp.hero)) return;
 if (cp.act !== 2 && cp.act !== 3) return;
 if (!isWorldNodeId(cp.actNode)) return;
 if (!Array.isArray(cp.route) || !cp.route.length || !cp.route.every(isWorldNodeId)) return;
 if (!cp.relicStats || typeof cp.relicStats !== 'object') return;
 const stats = cp.relicStats as Record<string, unknown>;
 const cleanStats: RunCheckpoint['relicStats'] = {
  damageBonus: number(stats.damageBonus, 10, true),
  hasteBonus: number(stats.hasteBonus, 10, true),
  speedBonus: number(stats.speedBonus, 10, true),
  bossDamageBonus: number(stats.bossDamageBonus, 10, true),
  damageReduction: number(stats.damageReduction, 0.9, true),
  goldBonus: number(stats.goldBonus, 10, true),
  xpBonus: number(stats.xpBonus, 10, true),
  magnetBonus: number(stats.magnetBonus, 10, true),
 };
 const skills = cp.skills && typeof cp.skills === 'object'
  ? Object.fromEntries(Object.entries(cp.skills as Record<string, unknown>).filter(([, v]) => typeof v === 'number' && Number.isFinite(v)).map(([k, v]) => [k, number(v, 10)]))
  : {};
 const pIn = (cp.passives && typeof cp.passives === 'object' ? cp.passives : {}) as Record<string, unknown>;
 const passives = { power: number(pIn.power, 5), haste: number(pIn.haste, 5), vitality: number(pIn.vitality, 5), speed: number(pIn.speed, 3) };
 const blessings = cp.blessings && typeof cp.blessings === 'object'
  ? Object.fromEntries(Object.entries(cp.blessings as Record<string, unknown>).filter(([, v]) => typeof v === 'number' && Number.isFinite(v) && (v as number) > 0).map(([k, v]) => [k, number(v, 99)])) as Partial<Record<BlessingId, number>>
  : {};
 const out: RunCheckpoint = {
  runId: cp.runId,
  hero: cp.hero as RunCheckpoint['hero'],
  rank: number(cp.rank, 3),
  act: cp.act,
  actNode: cp.actNode,
  route: [...cp.route],
  elapsed: number(cp.elapsed, 1e8, true),
  playerHp: number(cp.playerHp, 1e6, true),
  playerMaxHp: Math.max(1, number(cp.playerMaxHp, 1e6, true)),
  playerShield: number(cp.playerShield, 10),
  level: Math.max(1, number(cp.level, 1000)),
  xp: number(cp.xp, 1e9, true),
  xpNext: Math.max(1, number(cp.xpNext, 1e9, true)),
  weaponLevel: Math.max(1, number(cp.weaponLevel, 5)),
  evolved: cp.evolved === true,
  skills,
  passives,
  relics: Array.isArray(cp.relics) ? cp.relics.filter((x): x is RelicId => typeof x === 'string') : [],
  blessings,
  relicStats: cleanStats,
  rerolls: number(cp.rerolls, 99),
  timeStopCharges: number(cp.timeStopCharges, 99),
  kills: number(cp.kills),
  spawned: number(cp.spawned),
  escaped: number(cp.escaped),
  bosses: number(cp.bosses),
  gold: number(cp.gold),
  goldRaw: number(cp.goldRaw, 1e9, true),
 };
 if (cp.previewRewards && typeof cp.previewRewards === 'object') {
  for (const key of ['unlocked', 'revive', 'heal', 'reroll'] as const) {
   if ((cp.previewRewards as Record<string, unknown>)[key] === true) (out.previewRewards ??= {})[key] = true;
  }
 }
 const report = cleanReport(cp.report, out.hero);
 if (report) out.report = report;
 if (typeof cp.finalBossName === 'string' && cp.finalBossName.length && cp.finalBossName.length < 60) out.finalBossName = cp.finalBossName;
 return out;
}
export function parseSave(raw: string | null): SaveData {
 const defaults: SaveData = { version: 1, progressionEconomy: 2, gold: 0, history: [], invested: 0, clears: { warrior: 0, archer: 0, mage: 0 }, challengeUnlocked: 0, upgrades: emptyUpgrades(), bestTime: 0, bestKills: 0, totalRuns: 0, lastHero: 'warrior', settings: { music: 1, sfx: DEFAULT_SFX_VOLUME }, settledRuns: [] };
 try {
  const data = raw ? JSON.parse(raw) : null; if (!data || data.version !== 1) return defaults;
  if (data.playtestGoldGranted === true) defaults.playtestGoldGranted = true;
  if (Array.isArray(data.history)) defaults.history = data.history.slice(-20).map(cleanResult).filter((r: RunResult | undefined): r is RunResult => !!r);
  defaults.gold = number(data.gold); defaults.bestTime = number(data.bestTime, 1e8, true); defaults.bestKills = number(data.bestKills); defaults.totalRuns = number(data.totalRuns);
  for (const key of permanentKeys) {
   if (data.progressionEconomy === 2) defaults.upgrades[key] = number(data.upgrades?.[key], permanentLimit(key));
   else if (key !== 'timeStop' && key !== 'reroll') defaults.upgrades[key] = number(data.upgrades?.[key], 10) * 2;
  }
  defaults.invested = typeof data.invested === 'number' ? number(data.invested) : Object.entries(defaults.upgrades).reduce((sum, [key, level]) => sum + Array.from({ length: (key === 'timeStop' || key === 'reroll') ? 0 : data.progressionEconomy === 2 ? level : level / 2 }, (_, i) => Math.floor(12 * 1.65 ** i)).reduce((a, b) => a + b, 0), 0);
  const payments = data.upgradePayments && {
   ...data.upgradePayments,
   reroll: data.upgradePayments.reroll ?? (defaults.upgrades.reroll === 0 ? [] : undefined),
   timeStop: data.upgradePayments.timeStop ?? (defaults.upgrades.timeStop === 0 ? [] : undefined),
  };
  if (data.progressionEconomy === 2 && payments && permanentKeys.every(key =>
   Array.isArray(payments[key]) && payments[key].length === defaults.upgrades[key] &&
   payments[key].every((price: unknown) => typeof price === 'number' && Number.isSafeInteger(price) && price >= 0 && price <= defaults.invested)
  ) && permanentKeys.reduce((total, key) => total + payments[key].reduce((a: number, b: number) => a + b, 0), 0) <= defaults.invested) {
   defaults.upgradePayments = Object.fromEntries(permanentKeys.map(key => [key, payments[key]])) as UpgradePayments;
  }
  for (const hero of ['warrior', 'archer', 'mage'] as const) defaults.clears[hero] = number(data.clears?.[hero]);
  defaults.challengeUnlocked = number(data.challengeUnlocked, 3);
  if (typeof data.lastHero === 'string' && Object.hasOwn(HEROES, data.lastHero)) defaults.lastHero = data.lastHero;
  for (const key of ['music', 'sfx'] as const) if (typeof data.settings?.[key] === 'number') defaults.settings[key] = number(data.settings[key], 1, true);
  if (data.settings?.bgm === 1 || data.settings?.bgm === 2 || data.settings?.bgm === 3) defaults.settings.bgm = data.settings.bgm;
  if (Array.isArray(data.settledRuns)) defaults.settledRuns = data.settledRuns.filter((x: unknown) => typeof x === 'string' && x.length < 160).slice(-128);
  const cp = cleanCheckpoint(data.checkpoint);
  if (cp) defaults.checkpoint = cp;
  if (Array.isArray(data.exploredNodes)) defaults.exploredNodes = data.exploredNodes.filter(isWorldNodeId);
  if (Array.isArray(data.exploredEdges)) defaults.exploredEdges = data.exploredEdges.filter((x: unknown): x is string => typeof x === 'string' && x.length < 48);
  if (Array.isArray(data.clearedRoutes)) defaults.clearedRoutes = data.clearedRoutes.filter((x: unknown): x is string => typeof x === 'string' && x.length < 96);
 } catch { /* A corrupt save must never prevent boot. */ }
 return defaults;
}
// Used only to apportion old investments that predate per-rank payment records.
const legacyUpgradeWeight = (level: number) => Math.floor(BALANCE.baseCost + 12 * level + 3 * level * level);
export const upgradeCost = (level: number, key?: PermanentId) =>
 key === 'reroll' ? REROLL_PRICES[level] ?? 0 : key === 'timeStop' ? TIME_STOP.prices[level] ?? 0 : 100 * (level + 1);
function assignLegacyPayments(data: SaveData): UpgradePayments {
 // Older saves retain a total investment, but lack prices per rank. Allocate
 // that exact total using the original, unrounded rank prices.
 const weights = permanentKeys.map(key => Array.from({ length: data.upgrades[key] }, (_, level) => (key === 'timeStop' || key === 'reroll') ? upgradeCost(level, key) : legacyUpgradeWeight(level)));
 const basis = weights.flat().reduce((sum, price) => sum + price, 0);
 let running = 0, assigned = 0;
 return Object.fromEntries(permanentKeys.map((key, index) => [key, weights[index].map(price => {
  running += price;
  const next = Math.floor(data.invested * running / basis);
  const paid = next - assigned;
  assigned = next;
  return paid;
 })])) as UpgradePayments;
}

export class SaveStore {
 data: SaveData; persistent = true;
 recovered = false;
 recoveryReady = true;
 onPersistenceChange?: () => void;
 constructor(private storage?: StorageLike, loadedData?: SaveData) {
  if (loadedData) { this.data = loadedData; return; }
  let primary: string | null;
  try {
   this.storage ??= window.localStorage;
   primary = this.storage.getItem(SAVE_KEY);
  } catch {
   // A failed read must never lead to pagehide replacing an unseen save.
   this.storage = undefined;
   this.data = parseSave(null);
   this.persistent = false;
   return;
  }
  let recovery: string | null = null;
  try { recovery = this.storage.getItem(RECOVERY_KEY); }
  catch {
   if (primary === null) throw new SaveReadError('unavailable');
   this.recoveryReady = false;
  }
  const selected = selectSave(primary, recovery, parseSave);
  this.data = selected.data;
  this.recovered = selected.recovered;
  if (selected.raw === null) return;
  if (selected.recovered) this.writePrimary(selected.raw);
  else if (this.recoveryReady && selected.raw !== recovery) this.mirror(selected.raw);
 }
 protected setPersistent(value: boolean, recoveryReady = this.recoveryReady) {
  if (this.persistent === value && this.recoveryReady === recoveryReady) return;
  this.persistent = value;
  this.recoveryReady = recoveryReady;
  this.onPersistenceChange?.();
 }
 private mirror(raw: string) {
  try {
   this.storage!.setItem(RECOVERY_KEY, raw);
   this.setPersistent(true, this.storage!.getItem(RECOVERY_KEY) === raw);
  } catch { this.setPersistent(true, false); }
 }
 private writePrimary(raw: string) {
  if (!this.storage) throw new SaveReadError('unavailable');
  this.storage.setItem(SAVE_KEY, raw);
  if (this.storage.getItem(SAVE_KEY) !== raw) throw new SaveReadError('unavailable');
 }
 private persist(raw: string) {
  this.writePrimary(raw);
  this.mirror(raw);
 }
 write() {
  try { this.persist(serializeSave(this.data, parseSave)); }
  catch { this.setPersistent(false); }
 }
 async restore(data: SaveData) {
  this.persist(serializeSave(data, parseSave));
  this.data = data;
 }
 private payments() { return this.data.upgradePayments ?? assignLegacyPayments(this.data); }
 upgradeRefund(key: PermanentId): number {
  return this.payments()[key].at(-1) ?? 0;
 }
 purchase(key: PermanentId): boolean {
  if (!Object.hasOwn(PERMANENT, key)) return false;
  const level = this.data.upgrades[key], cost = upgradeCost(level, key);
  if (level >= permanentLimit(key) || this.data.gold < cost) return false;
  const payments = this.payments();
  payments[key].push(cost);
  this.data.upgradePayments = payments;
  this.data.gold -= cost;
  this.data.invested += cost;
  this.data.upgrades[key]++;
  this.write();
  return true;
 }
 downgrade(key: PermanentId): boolean {
  if (!Object.hasOwn(PERMANENT, key) || this.data.upgrades[key] === 0) return false;
  const payments = this.payments();
  const refund = payments[key].pop()!;
  this.data.upgradePayments = payments;
  this.data.gold = Math.min(1e9, this.data.gold + refund);
  this.data.invested -= refund;
  this.data.upgrades[key]--;
  this.write();
  return true;
 }
 refundUpgrades(): number {
  const refund = this.data.invested; this.data.gold = Math.min(1e9, this.data.gold + refund); this.data.invested = 0;
  delete this.data.upgradePayments;
  this.data.upgrades = emptyUpgrades(); this.write(); return refund;
 }
 saveCheckpoint(checkpoint: RunCheckpoint, exploredRoute?: WorldNodeId[]) {
  this.data.checkpoint = checkpoint;
  this.mergeExploration(exploredRoute ?? checkpoint.route, false);
  this.write();
 }
 clearCheckpoint() {
  if (!this.data.checkpoint) return;
  delete this.data.checkpoint;
  this.write();
 }
 private mergeExploration(route: WorldNodeId[], routeCleared: boolean) {
  if (!route.length) return;
  const nodes = new Set<WorldNodeId>(this.data.exploredNodes ?? ['forest_1']);
  for (const id of route) nodes.add(id);
  this.data.exploredNodes = [...nodes];
  const edges = new Set<string>(this.data.exploredEdges ?? []);
  for (let i = 1; i < route.length; i++) edges.add(edgeKey(route[i - 1], route[i]));
  this.data.exploredEdges = [...edges];
  if (routeCleared) {
   const routes = new Set<string>(this.data.clearedRoutes ?? []);
   routes.add(routeKey(route));
   this.data.clearedRoutes = [...routes];
  }
 }
 settle(result: RunResult): boolean {
  if (this.data.settledRuns.includes(result.runId)) return false;
  this.data.gold = Math.min(1e9, this.data.gold + number(result.gold)); this.data.bestTime = Math.max(this.data.bestTime, result.time); this.data.bestKills = Math.max(this.data.bestKills, result.kills); this.data.totalRuns++;
  if (result.cleared && Object.hasOwn(this.data.clears, result.hero)) { this.data.clears[result.hero]++; this.data.challengeUnlocked = Math.max(this.data.challengeUnlocked, Math.min(3, number(result.rank, 3) + 1)); }
  else if ((result.act ?? 1) >= 2) { this.data.challengeUnlocked = Math.max(this.data.challengeUnlocked, Math.min(3, number(result.rank, 3) + 1)); }
  if (result.route?.length) this.mergeExploration(result.route, result.worldCleared === true);
  delete this.data.checkpoint;
  const record = cleanResult(result); if (record) { this.data.history.push(record); this.data.history = this.data.history.slice(-20); }
  this.data.settledRuns.push(result.runId); this.data.settledRuns = this.data.settledRuns.slice(-128); this.write(); return true;
 }
}
