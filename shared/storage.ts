/**
 * Sandboxed-iframe safe storage helper for CrazyGames, Poki, and private browsers.
 * Falls back cleanly to in-memory storage if localStorage throws SecurityError.
 */

const memoryFallback = new Map<string, string>();

export function loadSave<T>(key: string, defaultValue: T): T {
  try {
    const raw = window.localStorage.getItem(key) ?? memoryFallback.get(key);
    if (!raw) return defaultValue;
    return { ...defaultValue, ...(JSON.parse(raw) as Partial<T>) };
  } catch {
    const raw = memoryFallback.get(key);
    if (!raw) return defaultValue;
    try {
      return { ...defaultValue, ...(JSON.parse(raw) as Partial<T>) };
    } catch {
      return defaultValue;
    }
  }
}

export function writeSave<T>(key: string, value: T): void {
  const serialized = JSON.stringify(value);
  memoryFallback.set(key, serialized);
  try {
    window.localStorage.setItem(key, serialized);
  } catch {
    // Sandboxed iframe without storage access; memory fallback keeps session alive
  }
}
