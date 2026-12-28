import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { RECOVERY_KEY } from '../game/save-recovery';

// Outside SharedPreferences so a damaged preferences file cannot erase both copies.
const file = { directory: Directory.Data, path: RECOVERY_KEY + '.json', encoding: Encoding.UTF8 } as const;

export const nativeRecovery = {
 async read(): Promise<string | null> {
  try {
   const { data } = await Filesystem.readFile(file);
   if (typeof data !== 'string') throw new Error('Unexpected save file content');
   return data;
  } catch (error) {
   if ((error as { code?: string })?.code === 'OS-PLUG-FILE-0008') return null;
   throw error;
  }
 },
 async write(data: string) {
  await Filesystem.writeFile({ ...file, data });
 },
};
