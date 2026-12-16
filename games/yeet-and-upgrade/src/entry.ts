/**
 * Page entry: start the portal SDK first, pick where the save lives, then load the game. main.ts reads the save
 * as soon as it loads, and on CrazyGames the Data module (cloud save) only works after SDK.init().
 */
import { portalSdk } from '../../../shared/portalSdk.ts';
import { saveBackend, useCrazyGamesData } from './save.ts';

/** Every key the game saves progress under (the language pick and the leaderboard identity stay local). */
const SAVE_KEYS = ['yeet-and-upgrade:v1'];

if (import.meta.env.DEV) {
  // ?cgmock=1 fakes the CrazyGames SDK with a working Data module (kept in localStorage under "cgmock:");
  // ?cgmock=off fakes one whose Data module is disabled (Progress Save not chosen at submission).
  // &ads=ok|unfilled|disabled|adblock picks what video ads do (default ok).
  const q = new URLSearchParams(location.search);
  // ?fresh=1 wipes the progress save (local and the cgmock cloud copy) to play as a brand-new player, then drops
  // itself from the URL so a reload keeps the new progress.
  if (q.get('fresh') === '1') {
    for (const key of SAVE_KEYS) {
      try {
        localStorage.removeItem(key);
        localStorage.removeItem(`cgmock:${key}`);
      } catch {
        /* no localStorage */
      }
    }
    q.delete('fresh');
    const rest = q.toString();
    history.replaceState(null, '', location.pathname + (rest ? `?${rest}` : '') + location.hash);
    console.info('[dev] ?fresh=1: save wiped, starting as a new player');
  }
  const mock = q.get('cgmock');
  const ads = q.get('ads') ?? 'ok';
  if (mock && !(window as unknown as { CrazyGames?: unknown }).CrazyGames) {
    const k = (key: string) => `cgmock:${key}`;
    const off = () => {
      throw { code: 'dataModuleDisabled', message: 'mock: Progress Save is off' };
    };
    (window as unknown as { CrazyGames: unknown }).CrazyGames = {
      SDK: {
        init: async () => undefined,
        // &muteAudio=true starts with CrazyGames' mute setting on; __cgMute(true|false) changes it later.
        game: {
          settings: { muteAudio: q.get('muteAudio') === 'true', disableChat: false },
          addSettingsChangeListener: (fn: (s: { muteAudio: boolean; disableChat: boolean }) => void) => {
            (window as unknown as Record<string, unknown>).__cgMute = (m: boolean) => fn({ muteAudio: m, disableChat: false });
          },
        },
        ad: {
          hasAdblock: async () => ads === 'adblock',
          requestAd: (_type: string, cb: { adStarted?: () => void; adFinished?: () => void; adError?: (e: unknown) => void }) => {
            window.setTimeout(() => {
              if (ads === 'ok') {
                cb.adStarted?.();
                window.setTimeout(() => cb.adFinished?.(), 300);
              } else {
                const code = ads === 'disabled' ? 'adsDisabled' : ads;
                cb.adError?.({ code, message: `mock: ${code}` });
              }
            }, 200);
          },
        },
        data:
          mock === 'off'
            ? { getItem: off, setItem: off, removeItem: off, clear: off }
            : {
                getItem: (key: string) => localStorage.getItem(k(key)),
                setItem: (key: string, v: string) => localStorage.setItem(k(key), v),
                removeItem: (key: string) => localStorage.removeItem(k(key)),
                clear: () => undefined,
              },
      },
    };
  }
}

void (async () => {
  try {
    await portalSdk.init();
  } catch {
    /* standalone */
  }
  if (portalSdk.portal === 'crazygames') useCrazyGamesData(SAVE_KEYS);
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__saveBackend = saveBackend();
  await import('./main.ts');
})();
