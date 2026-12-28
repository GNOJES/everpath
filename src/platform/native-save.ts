import type { PreferencesPlugin } from '@capacitor/preferences';
import { parseSave, SAVE_KEY, SaveStore } from '../game/save';
import { readValidSave, SaveReadError, selectSave, serializeSave } from '../game/save-recovery';
import type { SaveData } from '../game/types';
import { nativeRecovery } from './native-recovery';

type NativePreferences = Pick<PreferencesPlugin, 'get' | 'set'>;

class NativeSaveStore extends SaveStore {
 private restoring = false;
 private pending?: string;
 private writing?: Promise<void>;
 private mirrored: string | null = null;

 constructor(data: SaveData, private readonly preferences: NativePreferences, private readonly recovery: typeof nativeRecovery) {
  super(undefined, data);
 }

 async initialize(selected: ReturnType<typeof selectSave>, backup: string | null, migrating: boolean) {
  const { recovered, raw } = selected;
  this.recovered = recovered;
  this.mirrored = backup;
  if (raw === null) return;
  if (recovered || migrating) await this.persistNative(raw);
  else await this.mirrorNative(raw);
 }

 private async mirrorNative(raw: string) {
  if (raw !== this.mirrored) {
   try {
    await this.recovery.write(raw);
    if (await this.recovery.read() !== raw) throw new SaveReadError('unavailable');
    this.mirrored = raw;
   } catch {
    this.mirrored = null;
    this.setPersistent(true, false);
    return;
   }
  }
  this.setPersistent(true, true);
 }

 private async persistNative(raw: string) {
  await this.preferences.set({ key: SAVE_KEY, value: raw });
  if ((await this.preferences.get({ key: SAVE_KEY })).value !== raw) throw new SaveReadError('unavailable');
  await this.mirrorNative(raw);
 }

 override write() {
  if (this.restoring) return;
  try { this.pending = serializeSave(this.data, parseSave); }
  catch { this.setPersistent(false); return; }
  this.startWriting();
 }

 private startWriting() {
  if (this.writing) return;
  this.writing = this.drain().finally(() => {
   this.writing = undefined;
   if (this.pending !== undefined) this.startWriting();
  });
 }

 private async drain() {
  while (this.pending !== undefined) {
   const value = this.pending;
   this.pending = undefined;
   try { await this.persistNative(value); }
   catch { this.setPersistent(false); }
  }
 }

 override async restore(data: SaveData) {
  if (this.restoring) throw new Error('Restore in progress');
  this.restoring = true;
  try {
   await this.flush();
   await this.persistNative(serializeSave(data, parseSave));
   this.data = data;
  } finally {
   this.restoring = false;
  }
 }

 async flush() {
  while (this.writing) await this.writing;
 }
}

export async function openNativeSave(preferences: NativePreferences, readLegacy: () => string | null, recovery = nativeRecovery) {
 const { value } = await preferences.get({ key: SAVE_KEY });
 let backup: string | null;
 try { backup = await recovery.read(); }
 catch (error) {
  // A failed file read is not proof of a fresh install. Only continue with a valid primary.
  const data = readValidSave(value, parseSave);
  if (!data) throw error;
  const store = new NativeSaveStore(data, preferences, recovery);
  store.recoveryReady = false;
  return store;
 }
 // WebView is a one-time migration source. Never roll back a damaged native save to a stale WebView.
 const legacy = value === null && backup === null ? readLegacy() : null;
 const selected = selectSave(value ?? legacy, backup, parseSave);
 const store = new NativeSaveStore(selected.data, preferences, recovery);
 await store.initialize(selected, backup, legacy !== null);
 return store;
}
