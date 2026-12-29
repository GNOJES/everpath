import { expect, it, vi } from 'vitest';
import { decodeBackup, encodeBackup } from '../src/game/backup';
import { parseSave, RECOVERY_KEY, SAVE_KEY, SaveStore } from '../src/game/save';
import { GameSimulation } from '../src/game/simulation';
import { openNativeSave } from '../src/platform/native-save';

const legacy = JSON.stringify({ version: 1, gold: 500, upgrades: { attack: 2 }, bestTime: 80, settledRuns: ['old'] });
const valid = JSON.stringify({ ...parseSave(null), gold: 436, settings: { music: .4, sfx: .5, bgm: 2 } });
function disk(primary: string | null, backup: string | null = null) {
 const values = new Map<string,string>();
 if (primary !== null) values.set(SAVE_KEY, primary);
 if (backup !== null) values.set(RECOVERY_KEY, backup);
 return {
  values, getItem: (key: string) => values.get(key) ?? null,
  setItem: vi.fn((key: string, value: string) => { values.set(key, value); }),
 };
}

it('opens legacy data byte-for-byte and migrates levels once even after repair', () => {
 const storage = disk(legacy);
 const first = new SaveStore(storage);
 expect(storage.getItem(SAVE_KEY)).toBe(legacy);
 expect(storage.getItem(RECOVERY_KEY)).toBe(legacy);
 expect(first.data.upgrades.attack).toBe(4);
 storage.values.delete(SAVE_KEY);
 const restored = new SaveStore(storage);
 expect(restored.recovered).toBe(true);
 expect(restored.data).toEqual(first.data);
 restored.write();
 expect(new SaveStore(storage).data).toEqual(first.data);
});

it.each([null, '', 'null', '{', '{}', '{"version":1}', '{"version":1,"gold":-1}',
 '{"version":1,"gold":"0"}', '{"version":1,"gold":3,"history":[{}]}',
 '{"version":1,"gold":3,"upgrades":[]}', '{"version":1,"gold":3,"checkpoint":{}}',
 '{"version":1,"gold":3,"progressionEconomy":2,"upgrades":{"attack":999}}',
])('repairs missing or invalid primary %# from the good copy', bad => {
 const storage = disk(bad, valid);
 const store = new SaveStore(storage);
 expect(store.recovered).toBe(true);
 expect(store.data).toEqual(parseSave(valid));
 expect(storage.getItem(SAVE_KEY)).toBe(valid);
 expect(storage.getItem(RECOVERY_KEY)).toBe(valid);
 expect(new SaveStore(storage).recovered).toBe(false);
});

it('keeps the latest paid prices, checkpoint, refund and settlement through repeated failures', () => {
 const storage = disk(valid);
 const store = new SaveStore(storage);
 store.purchase('hp');
 store.purchase('attack');
 const sim = new GameSimulation('mage',store.data,()=>.5);
 sim.state.status = 'crossroad';
 expect(sim.chooseCrossroad('canyon_2')).toBe(true);
 expect(sim.chooseRelic('wolf_fang')).toBe(true);
 store.saveCheckpoint(sim.createCheckpoint());
 storage.values.set(SAVE_KEY,'{');
 const restored = new SaveStore(storage);
 expect(restored.data).toEqual(store.data);
 expect(restored.downgrade('hp')).toBe(true);
 expect(restored.data.gold).toBe(336);
 const result = { ...sim.result(), gold: 76 };
 expect(restored.settle(result)).toBe(true);
 storage.values.set(SAVE_KEY,'[]');
 const reopened = new SaveStore(storage);
 expect(reopened.data).toEqual(restored.data);
 expect(reopened.data.checkpoint).toBeUndefined();
 expect(reopened.settle(result)).toBe(false);
 expect(reopened.data.gold).toBe(412);
 expect(decodeBackup(encodeBackup(reopened.data))).toEqual(reopened.data);
});

it('keeps good primary over stale or damaged recovery, and refreshes it on explicit import', async () => {
 const storage = disk(valid,'{');
 const store = new SaveStore(storage);
 expect(storage.getItem(RECOVERY_KEY)).toBe(valid);
 await store.restore(decodeBackup(encodeBackup(parseSave(legacy))));
 storage.values.delete(SAVE_KEY);
 expect(new SaveStore(storage).data).toEqual(parseSave(legacy));
});

it.each([['{',null],['oops','[]'],['{"version":2,"gold":500}',valid], [null,'not json']])('never changes unusable or newer saves %#', (primary, backup) => {
 const storage = disk(primary, backup);
 expect(() => new SaveStore(storage)).toThrow();
 expect(storage.setItem).not.toHaveBeenCalled();
});

it('does not copy a failed write to the recovery slot and can retry', () => {
 const storage = disk(valid,valid);
 const store = new SaveStore(storage);
 storage.setItem.mockImplementationOnce(key => { storage.values.set(key, '{'); });
 store.purchase('attack');
 expect(store.persistent).toBe(false);
 expect(storage.getItem(RECOVERY_KEY)).toBe(valid);
 store.write();
 expect(store.persistent).toBe(true);
 expect(new SaveStore(storage).data).toEqual(store.data);
});

it('does not overwrite inaccessible storage on a later lifecycle write', () => {
 const storage = disk(valid);
 const store = new SaveStore({ ...storage, getItem() { throw Error('read'); } });
 store.write();
 expect(store.persistent).toBe(false);
 expect(storage.setItem).not.toHaveBeenCalled();
});

function device(value: string | null, backup: string | null) {
 const prefs = {
  get: vi.fn(async () => ({ value })),
  set: vi.fn(async (entry: { value: string }) => { value = entry.value; }),
 };
 const file = {
  read: vi.fn(async () => backup),
  write: vi.fn(async (raw: string) => { backup = raw; }),
 };
 const old = vi.fn(() => legacy);
 return { prefs, file, old, open: () => openNativeSave(prefs,old,file) };
}

it('uses the separate Android file before stale WebView data and serializes recovery after purchases', async () => {
 const d = device(null,valid);
 const store = await d.open();
 expect(store.recovered).toBe(true);
 expect(d.old).not.toHaveBeenCalled();
 store.purchase('attack');
 store.purchase('hp');
 store.purchase('speed');
 await store.flush();
 expect(await d.file.read()).toBe(JSON.stringify(store.data));
 await d.prefs.set({ value: '{bad' });
 const repaired = await d.open();
 expect(repaired.data).toEqual(store.data);
 expect((await d.prefs.get()).value).toEqual(await d.file.read());
 expect((await d.open()).recovered).toBe(false);
});

it('keeps native data through a file write failure and repairs the file on retry', async () => {
 const d = device(valid, valid);
 const store = await d.open();
 d.file.write.mockRejectedValueOnce(Error('full'));
 store.purchase('attack');
 await store.flush();
 expect(store.persistent).toBe(true);
 expect(store.recoveryReady).toBe(false);
 expect(await d.file.read()).toBe(valid);
 expect(JSON.parse((await d.prefs.get()).value!)).toEqual(store.data);
 store.write();
 await store.flush();
 expect(store.recoveryReady).toBe(true);
 expect(await d.file.read()).toBe(JSON.stringify(store.data));
});

it('does not migrate stale Android data on corruption, read failure, or failed repair', async () => {
 const d = device('{','bad');
 await expect(d.open()).rejects.toThrow('damaged');
 expect(d.prefs.set).not.toHaveBeenCalled();
 expect(d.old).not.toHaveBeenCalled();
 d.file.read.mockRejectedValueOnce(Error('I/O'));
 await expect(d.open()).rejects.toThrow('I/O');
 expect(d.file.write).not.toHaveBeenCalled();
 const failed = device('{',valid);
 failed.prefs.set.mockRejectedValueOnce(Error('full'));
 await expect(failed.open()).rejects.toThrow('full');
 expect(await failed.file.read()).toBe(valid);
 expect((await failed.open()).data.gold).toBe(436);
});

it('continues with good primary data if only the recovery read fails, but never treats an I/O error as a new install', async () => {
 const d = device(valid, null);
 d.file.read.mockRejectedValueOnce(Error('I/O'));
 const store = await d.open();
 expect(store.data.gold).toBe(436);
 expect(store.recoveryReady).toBe(false);
 expect(d.file.write).not.toHaveBeenCalled();
 store.write();
 await store.flush();
 expect(store.recoveryReady).toBe(true);
 const missing = device(null, valid);
 missing.file.read.mockRejectedValueOnce(Error('I/O'));
 await expect(missing.open()).rejects.toThrow('I/O');
 expect(missing.old).not.toHaveBeenCalled();
 expect(missing.prefs.set).not.toHaveBeenCalled();
});

it('retains a readable web primary if the mirror is unavailable and retries on the next write', () => {
 const storage = disk(valid);
 const read = vi.spyOn(storage,'getItem').mockReturnValueOnce(valid).mockImplementationOnce(()=>{throw Error('I/O');});
 const store = new SaveStore(storage);
 expect(store.data.gold).toBe(436);
 expect(store.recoveryReady).toBe(false);
 expect(storage.setItem).not.toHaveBeenCalled();
 read.mockRestore();
 store.write();
 expect(store.recoveryReady).toBe(true);
 expect(storage.getItem(RECOVERY_KEY)).toBe(valid);
});

it('does not replace either copy when the in-memory save is malformed', async () => {
 const storage = disk(valid,valid);
 const store = new SaveStore(storage);
 store.data.gold = NaN;
 store.write();
 expect(store.persistent).toBe(false);
 await expect(store.restore(store.data)).rejects.toThrow();
 expect(storage.setItem).not.toHaveBeenCalled();
});
