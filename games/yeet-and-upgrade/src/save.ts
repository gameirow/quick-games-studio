/**
 * Progress save. On CrazyGames the game saves through the SDK Data module (cloud save, synced across devices for
 * signed-in players; the SDK keeps guests' data itself and moves it to their account when they sign in). CrazyGames
 * asks games to rely on it fully, so nothing is written to localStorage there. Everywhere else (Poki, standalone,
 * dev) it falls back to shared/storage.ts (localStorage, or memory in a sandboxed iframe).
 *
 * The Data module only works once the SDK is initialized, and if "Progress Save" was chosen at submission (otherwise
 * it throws dataModuleDisabled): `useCrazyGamesData()` checks that once, in entry.ts, before main.ts loads the save.
 */
import { loadSave as loadLocal, writeSave as writeLocal } from '../../../shared/storage.ts';

interface DataModule {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

let cloud: DataModule | null = null;

/** Where the save lives, for the README/QA and the dev hook. */
export function saveBackend(): 'crazygames-data' | 'local' {
  return cloud ? 'crazygames-data' : 'local';
}

/**
 * Switch to the CrazyGames Data module if it works here. `keys` are this game's save keys: a save kept in
 * localStorage by an older build is moved into the Data module once (only if the Data module has none yet), then
 * removed from localStorage so it can't be copied into another account later.
 */
export function useCrazyGamesData(keys: string[]): boolean {
  let data: DataModule | undefined;
  try {
    data = (window as unknown as { CrazyGames?: { SDK?: { data?: DataModule } } }).CrazyGames?.SDK?.data;
  } catch {
    return false; // SDK disabled on this domain
  }
  if (!data) return false;
  try {
    for (const key of keys) {
      let local: string | null = null;
      try {
        local = window.localStorage.getItem(key);
      } catch {
        /* no localStorage */
      }
      if (local === null) continue;
      if (data.getItem(key) === null) data.setItem(key, local);
      try {
        window.localStorage.removeItem(key);
      } catch {
        /* ignore */
      }
    }
    data.getItem(keys[0] ?? 'probe'); // throws dataModuleDisabled when Progress Save is off
    cloud = data;
    return true;
  } catch {
    cloud = null;
    return false;
  }
}

export function loadSave<T>(key: string, defaultValue: T): T {
  if (!cloud) return loadLocal(key, defaultValue);
  try {
    const raw = cloud.getItem(key);
    if (!raw) return defaultValue;
    return { ...defaultValue, ...(JSON.parse(raw) as Partial<T>) };
  } catch {
    return defaultValue;
  }
}

export function writeSave<T>(key: string, value: T): void {
  if (!cloud) {
    writeLocal(key, value);
    return;
  }
  try {
    // The SDK debounces writes (about 1 s) and caps a game's data at 1 MB; this save is about 1 KB.
    cloud.setItem(key, JSON.stringify(value));
  } catch {
    // dataLimitExcedeed or a transient SDK error: keep playing; the next persist() tries again.
  }
}
