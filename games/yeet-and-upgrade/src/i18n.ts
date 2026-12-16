/**
 * Translations. English is the source language: every key is the English text itself, so a missing
 * translation simply shows English. `tr()` translates a fixed string (the UI and canvas text sinks
 * call it), `tf()` translates a template like 'Fly {n} m' and fills in the values.
 *
 * Language: ?lang=xx, then the player's own pick (the 🌐 button), then the CrazyGames SDK locale,
 * then the browser's languages, else English.
 */
import { de } from './lang/de.ts';
import { es } from './lang/es.ts';
import { fr } from './lang/fr.ts';
import { pt } from './lang/pt.ts';

type Dict = Record<string, string>;
const DICTS: Record<string, Dict> = { es, pt, fr, de };
export const LANGS = ['en', 'es', 'pt', 'fr', 'de'] as const;
/** Each language in its own words (for the picker; never translated). */
export const LANG_NAMES: Record<string, string> = { en: 'English', es: 'Español', pt: 'Português', fr: 'Français', de: 'Deutsch' };
const PICK_KEY = 'yeet-and-upgrade:lang';

function picked(): string | null {
  try {
    return localStorage.getItem(PICK_KEY);
  } catch {
    return null;
  }
}

/** Save the player's language and reload, so every text is rebuilt in it. */
export function pickLang(code: string): void {
  try {
    localStorage.setItem(PICK_KEY, code);
  } catch {
    /* private mode: the reload below still uses ?lang */
  }
  const u = new URL(location.href);
  u.searchParams.delete('lang');
  location.replace(u.toString());
}

function sdkLocale(): string | undefined {
  try {
    const w = window as unknown as {
      CrazyGames?: { SDK?: { user?: { systemInfo?: { locale?: string } } } };
      bridge?: { platform?: { language?: string } };
    };
    return w.CrazyGames?.SDK?.user?.systemInfo?.locale ?? w.bridge?.platform?.language;
  } catch {
    return undefined;
  }
}

function detect(): string {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'en';
  const q = new URLSearchParams(location.search).get('lang');
  const cands = [q, picked(), sdkLocale(), ...(navigator.languages ?? []), navigator.language];
  for (const c of cands) {
    if (!c) continue;
    const l = c.toLowerCase().slice(0, 2);
    if (l === 'en' || DICTS[l]) return l;
  }
  return 'en';
}

export const lang = detect();
const dict: Dict | null = DICTS[lang] ?? null;
if (typeof document !== 'undefined') document.documentElement.lang = lang;

/** Dev only: text that reached the screen without a translation (see window.__i18n). */
const misses = new Set<string>();
/** Recent tf() results, so the miss list does not report text that is already translated. */
const made = new Set<string>();
const hasWords = /[A-Za-z]{2}/;

/** Translate a fixed string (exact match; anything unknown stays as it is). */
export function tr(s: string): string {
  if (!dict || !s) return s;
  const hit = dict[s];
  if (hit !== undefined) return hit;
  if (import.meta.env?.DEV && hasWords.test(s) && !made.has(s)) misses.add(s);
  return s;
}

/** Translate a template and fill in its {placeholders}. Values are inserted as given. */
export function tf(key: string, vars: Record<string, string | number> = {}): string {
  const tpl = dict?.[key] ?? key;
  if (dict && dict[key] === undefined && import.meta.env?.DEV) misses.add(key);
  const out = tpl.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
  if (dict) {
    if (made.size > 400) made.clear();
    made.add(out);
  }
  return out;
}

if (typeof window !== 'undefined' && import.meta.env?.DEV) {
  (window as unknown as { __i18n: unknown }).__i18n = { lang, misses: () => [...misses] };
}
