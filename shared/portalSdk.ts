/**
 * Unified web-portal SDK bridge for CrazyGames SDK v3, Poki SDK, and local dev.
 * Safe no-op in standalone browser builds so every game works everywhere without crashing.
 */

export type PortalKind = 'crazygames' | 'poki' | 'standalone';

export interface PortalUser {
  username: string;
  profilePictureUrl?: string;
  isGuest: boolean;
}

interface PortalCallbacks {
  onPause?: () => void;
  onResume?: () => void;
  onMute?: (muted: boolean) => void;
}

declare global {
  interface Window {
    CrazyGames?: {
      SDK?: {
        init?: () => Promise<void>;
        game?: {
          loadingStart?: () => void;
          loadingStop?: () => void;
          gameplayStart?: () => void;
          gameplayStop?: () => void;
          happytime?: () => void;
        };
        user?: {
          isUserAccountAvailable?: boolean;
          getUser?: () => Promise<{ username?: string; profilePictureUrl?: string } | null>;
          getUserToken?: (opts?: { signingKeyType?: 'IN_GAME_AUTH' }) => Promise<string>;
        };
        leaderboard?: {
          submitScore?: (payload: { score: number; encryptedScore?: string }) => Promise<void> | void;
        };
        ad?: {
          requestAd?: (
            type: 'midgame' | 'rewarded',
            callbacks: {
              adStarted?: () => void;
              adFinished?: () => void;
              adError?: (err: unknown) => void;
            },
          ) => void;
        };
      };
    };
    PokiSDK?: {
      init?: () => Promise<void>;
      gameLoadingFinished?: () => void;
      gameplayStart?: () => void;
      gameplayStop?: () => void;
      commercialBreak?: (onStart?: () => void) => Promise<void>;
      rewardedBreak?: (onStart?: () => void) => Promise<boolean>;
    };
  }
}

class PortalSDKBridge {
  public portal: PortalKind = 'standalone';
  private initialized = false;
  private gameplayActive = false;
  private callbacks: PortalCallbacks = {};
  /**
   * Why the last video ad didn't play, from CrazyGames' adError ('adsDisabled' in Basic Launch / Kids mode,
   * 'adblock', 'unfilled', 'adCooldown', 'other'), or null after an ad played. Lets a game hide rewarded-ad
   * buttons that can't work (CrazyGames rejects ad buttons without effect) and tell the player why.
   */
  public lastAdError: string | null = null;

  public async init(callbacks: PortalCallbacks = {}): Promise<PortalKind> {
    this.callbacks = callbacks;
    if (this.initialized) return this.portal;
    this.initialized = true;

    try {
      if (window.CrazyGames?.SDK) {
        this.portal = 'crazygames';
        await window.CrazyGames.SDK.init?.();
      } else if (window.PokiSDK) {
        this.portal = 'poki';
        await window.PokiSDK.init?.();
      } else {
        this.portal = 'standalone';
      }
    } catch {
      this.portal = 'standalone';
    }
    return this.portal;
  }

  public loadingStart(): void {
    try {
      window.CrazyGames?.SDK?.game?.loadingStart?.();
    } catch {
      // Ignore portal errors in local preview
    }
  }

  public loadingFinished(): void {
    try {
      window.CrazyGames?.SDK?.game?.loadingStop?.();
      window.PokiSDK?.gameLoadingFinished?.();
    } catch {
      // Ignore
    }
  }

  public gameplayStart(): void {
    if (this.gameplayActive) return;
    this.gameplayActive = true;
    try {
      window.CrazyGames?.SDK?.game?.gameplayStart?.();
      window.PokiSDK?.gameplayStart?.();
    } catch {
      // Ignore
    }
  }

  public gameplayStop(): void {
    if (!this.gameplayActive) return;
    this.gameplayActive = false;
    try {
      window.CrazyGames?.SDK?.game?.gameplayStop?.();
      window.PokiSDK?.gameplayStop?.();
    } catch {
      // Ignore
    }
  }

  public happyTime(): void {
    try {
      window.CrazyGames?.SDK?.game?.happytime?.();
    } catch {
      // Ignore
    }
  }

  public async getUser(): Promise<PortalUser | null> {
    try {
      const user = await window.CrazyGames?.SDK?.user?.getUser?.();
      if (user?.username) {
        return {
          username: user.username,
          profilePictureUrl: user.profilePictureUrl,
          isGuest: false,
        };
      }
    } catch {
      // Standalone or guest mode
    }
    return null;
  }

  /**
   * CrazyGames user token (a signed JWT, valid 1 h) for the player who is signed in, or null for
   * guests and other portals. Send it to your own server, which must verify it; never decode it
   * here. Do not store it: the SDK caches and refreshes it.
   */
  public async getUserToken(): Promise<string | null> {
    try {
      const user = window.CrazyGames?.SDK?.user;
      if (!user?.isUserAccountAvailable || !user.getUserToken) return null;
      return (await user.getUserToken({ signingKeyType: 'IN_GAME_AUTH' })) || null;
    } catch {
      return null; // userNotAuthenticated, or not on CrazyGames
    }
  }

  public async submitPortalScore(score: number, encryptionKey?: string): Promise<boolean> {
    const cleanScore = Math.max(0, Math.floor(score));
    const submitFn = window.CrazyGames?.SDK?.leaderboard?.submitScore;
    if (!submitFn || cleanScore <= 0) return false;
    try {
      let encryptedScore: string | undefined;
      if (encryptionKey && window.crypto?.subtle) {
        const rawKey = Uint8Array.from(atob(encryptionKey), (c) => c.charCodeAt(0));
        const key = await window.crypto.subtle.importKey('raw', rawKey, 'AES-GCM', false, ['encrypt']);
        const iv = window.crypto.getRandomValues(new Uint8Array(12));
        const encoded = new TextEncoder().encode(String(cleanScore));
        const cipher = new Uint8Array(
          await window.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded),
        );
        const combined = new Uint8Array(iv.length + cipher.length);
        combined.set(iv, 0);
        combined.set(cipher, iv.length);
        encryptedScore = btoa(String.fromCharCode(...combined));
      }
      await submitFn(encryptedScore ? { score: cleanScore, encryptedScore } : { score: cleanScore });
      return true;
    } catch {
      return false;
    }
  }

  public async showMidgameAd(): Promise<void> {
    const wasPlaying = this.gameplayActive;
    if (wasPlaying) this.gameplayStop();

    const begin = () => {
      this.callbacks.onPause?.();
      this.callbacks.onMute?.(true);
    };
    const end = () => {
      this.callbacks.onMute?.(false);
      this.callbacks.onResume?.();
    };

    try {
      if (this.portal === 'crazygames' && window.CrazyGames?.SDK?.ad?.requestAd) {
        await new Promise<void>((resolve) => {
          window.CrazyGames!.SDK!.ad!.requestAd!('midgame', {
            adStarted: begin,
            adFinished: () => {
              end();
              resolve();
            },
            adError: (err) => {
              this.lastAdError = (err as { code?: string } | undefined)?.code ?? 'other';
              end();
              resolve();
            },
          });
        });
      } else if (this.portal === 'poki' && window.PokiSDK?.commercialBreak) {
        await window.PokiSDK.commercialBreak(begin);
        end();
      }
    } catch {
      end();
    }
  }

  public async showRewardedAd(): Promise<boolean> {
    const wasPlaying = this.gameplayActive;
    if (wasPlaying) this.gameplayStop();

    const begin = () => {
      this.callbacks.onPause?.();
      this.callbacks.onMute?.(true);
    };
    const end = () => {
      this.callbacks.onMute?.(false);
      this.callbacks.onResume?.();
    };

    try {
      if (this.portal === 'crazygames' && window.CrazyGames?.SDK?.ad?.requestAd) {
        return await new Promise<boolean>((resolve) => {
          window.CrazyGames!.SDK!.ad!.requestAd!('rewarded', {
            adStarted: begin,
            adFinished: () => {
              this.lastAdError = null;
              end();
              resolve(true);
            },
            adError: (err) => {
              this.lastAdError = (err as { code?: string } | undefined)?.code ?? 'other';
              end();
              resolve(false);
            },
          });
        });
      }
      if (this.portal === 'poki' && window.PokiSDK?.rewardedBreak) {
        const granted = await window.PokiSDK.rewardedBreak(begin);
        end();
        return Boolean(granted);
      }
      // In standalone local dev, grant reward immediately for testing UX
      return true;
    } catch {
      end();
      return false;
    }
  }
}

export const portalSdk = new PortalSDKBridge();
