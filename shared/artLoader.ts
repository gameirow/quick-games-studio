/**
 * Non-blocking Nano Banana 3 drop-in sprite & image loader.
 * Games boot immediately in < 0.2s with high-craft procedural fallback visuals,
 * and seamlessly render Nano Banana 3 transparent PNGs whenever they exist in public/art/.
 */

export class ArtLoader<TKey extends string> {
  private readonly images = new Map<TKey, HTMLImageElement>();
  private readonly ready = new Set<TKey>();

  constructor(manifest: Record<TKey, string>) {
    for (const [key, src] of Object.entries(manifest) as Array<[TKey, string]>) {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          this.images.set(key, img);
          this.ready.add(key);
        }
      };
      img.onerror = () => {
        // Art not yet generated — procedural renderer takes over cleanly with zero console spam.
      };
      img.src = src;
    }
  }

  public get(key: TKey): HTMLImageElement | null {
    return this.ready.has(key) ? (this.images.get(key) ?? null) : null;
  }

  public has(key: TKey): boolean {
    return this.ready.has(key);
  }
}
