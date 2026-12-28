import type { SaveData } from './types';

export const SAVE_KEY = 'everpath.save.v1';
export const RECOVERY_KEY = SAVE_KEY + '.recovery';

export class SaveReadError extends Error {
 constructor(readonly reason: 'damaged' | 'newer' | 'unavailable') {
  super(reason);
 }
}

// Old v1 saves can omit newer fields. Reject values the forgiving game decoder
// would silently discard or reset while allowing it to supply missing defaults.
function retained(input: unknown, decoded: unknown): boolean {
 if (input === decoded) return true;
 if (Array.isArray(input)) {
  return Array.isArray(decoded) && input.length === decoded.length && input.every((v, i) => retained(v, decoded[i]));
 }
 if (!input || typeof input !== 'object' || !decoded || typeof decoded !== 'object' || Array.isArray(decoded)) return false;
 return Object.entries(input).every(([key, v]) =>
  Object.hasOwn(decoded, key) && retained(v, (decoded as Record<string, unknown>)[key]));
}

type Decode = (raw: string | null) => SaveData;
export function readValidSave(raw: string | null, decode: Decode) {
 if (!raw) return;
 let input;
 try { input = JSON.parse(raw); } catch { return; }
 if (input?.version > 1 || input?.progressionEconomy > 2) throw new SaveReadError('newer');
 if (input?.version !== 1 || !Number.isSafeInteger(input.gold) || input.gold < 0) return;
 const data = decode(raw);
 if (input.progressionEconomy === undefined || input.progressionEconomy === 1) {
  // Before economy 2 the four base upgrades had ten ranks and were doubled on load.
  if (input.upgrades !== undefined) {
   if (!input.upgrades || typeof input.upgrades !== 'object' || Array.isArray(input.upgrades)) return;
   for (const [key, level] of Object.entries(input.upgrades)) {
    if (!['attack','hp','speed','gold'].includes(key) || typeof level !== 'number' || !Number.isInteger(level) || level < 0 || level > 10) return;
   }
   delete input.upgrades;
  }
  delete input.progressionEconomy;
 }
 return retained(input, data) ? data : undefined;
}

export function selectSave(primary: string | null, recovery: string | null, decode: Decode) {
 if (primary === null && recovery === null) return { data: decode(null), raw: null, recovered: false };
 const current = readValidSave(primary, decode);
 if (current) return { data: current, raw: primary, recovered: false };
 const backup = readValidSave(recovery, decode);
 if (backup) return { data: backup, raw: recovery, recovered: true };
 throw new SaveReadError('damaged');
}

export function serializeSave(data: SaveData, decode: Decode) {
 const value = JSON.stringify(data);
 if (!readValidSave(value, decode)) throw new SaveReadError('damaged');
 return value;
}
