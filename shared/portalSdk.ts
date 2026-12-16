/**
 * Unified web-portal SDK bridge for:
 *   - CrazyGames SDK v3
 *   - Poki SDK v2
 *   - Playgama Bridge SDK v2 (routes to Playgama, Playhop, MSN Games, Yandex, YouTube Playables, etc.)
 *   - GameDistribution HTML5 SDK
 *   - GamePix SDK v3
 *   - Lagged HTML5 SDK
 *   - Y8 Minimal SDK 2.0
 *   - GameMonetize HTML5 SDK
 *   - Standalone / itch.io / local dev (safe no-op)
 *
 * Each packaged portal build injects exactly ONE portal SDK script tag into index.html.
 * This bridge detects whichever SDK is present and normalizes lifecycle, audio/pause, score, and ad calls.
 */

export type PortalKind =
  | 'crazygames'
  | 'poki'
  | 'playgama'
  | 'gamedistribution'
  | 'gamepix'
  | 'lagged'
  | 'y8'
  | 'gamemonetize'
  | 'standalone';

export interface PortalUser {
  username: string;
  profilePictureUrl?: string;
  isGuest: boolean;
}

export interface PortalCallbacks {
  onPause?: () => void;
  onResume?: () => void;
  onMute?: (muted: boolean) => void;
}

interface PortalRuntimeConfig {
  portal?: PortalKind;
  gamedistribution?: { gameId?: string };
  lagged?: { devId?: string; publisherId?: string };
  y8?: { appId?: string; gameId?: string };
  gamemonetize?: { gameId?: string };
}

interface Y8SdkInstance {
  init?: (
    appConfig: { appId: string; autoLogin?: boolean },
    adConfig?: { gameId: string; preloadAdBreaks?: string; sound?: string; onReady?: () => void },
  ) => void;
  showAd?: (opts: {
    type: 'start' | 'next' | 'pause' | 'browse' | 'reward';
    name: string;
    beforeAd?: () => void;
    afterAd?: () => void;
    beforeReward?: (showAdFn: () => void) => void;
    adViewed?: () => void;
    adDismissed?: () => void;
    adBreakDone?: (info?: { breakStatus?: string }) => void;
  }) => Promise<void> | void;
}

declare global {
  interface Window {
    __PORTAL_CONFIG__?: PortalRuntimeConfig;
    __PORTAL_EVENTS__?: Array<[string, { name?: string }]>;
    __PORTAL_ON_EVENT__?: (portal: string, event: { name?: string }) => void;
    __PORTAL_SDK_EVENT_HANDLER__?: (portal: string, event: { name?: string }) => void;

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

    bridge?: {
      initialize?: () => Promise<void>;
      platform?: {
        id?: string;
        language?: string;
        sendMessage?: (message: string) => void;
      };
      game?: {
        on?: (event: string, cb: (state: string) => void) => void;
      };
      advertisement?: {
        isInterstitialSupported?: boolean;
        isRewardedSupported?: boolean;
        on?: (event: string, cb: (state: string) => void) => void;
        showInterstitial?: (placement?: string) => void;
        showRewarded?: (placement?: string) => void;
      };
    };

    GD_OPTIONS?: {
      gameId?: string;
      debug?: boolean;
      onEvent?: (event: { name?: string }) => void;
    };
    gdsdk?: {
      showAd?: (type?: 'rewarded' | 'interstitial') => Promise<void>;
      preloadAd?: (type?: 'rewarded' | 'interstitial') => Promise<void>;
      openConsole?: () => void;
    };

    GamePix?: {
      interstitialAd?: () => Promise<{ success?: boolean } | void>;
      rewardAd?: () => Promise<{ success?: boolean } | void>;
      updateScore?: (score: number) => void;
      happyMoment?: () => void;
      game?: {
        gameLoaded?: (cb?: () => void) => void;
      };
      on?: {
        pause?: () => void;
        resume?: () => void;
        soundOn?: () => void;
        soundOff?: () => void;
      };
    };

    LaggedAPI?: {
      init?: (devId: string, publisherId: string) => void;
      APIAds?: {
        show?: (cb?: () => void) => void;
      };
      GEvents?: {
        reward?: (
          canShowCb: (canShow: boolean, showAdFn: () => void) => void,
          resultCb: (success: boolean) => void,
        ) => void;
      };
    };

    y8?: {
      sdk?: () => Y8SdkInstance;
      emitReadyEvent?: () => void;
    };

    SDK_OPTIONS?: {
      gameId?: string;
      onEvent?: (event: { name?: string }) => void;
    };
    sdk?: {
      showBanner?: () => void;
    };
  }
}

class PortalSDKBridge {
  public portal: PortalKind = 'standalone';
  private initPromise: Promise<PortalKind> | null = null;
  private gameplayActive = false;
  private callbacks: PortalCallbacks = {};
  private y8Sdk: Y8SdkInstance | null = null;

  // Playgama Bridge state callbacks (wired once, consumed per ad call)
  private pgInterstitialHandler: ((state: string) => void) | null = null;
  private pgRewardedHandler: ((state: string) => void) | null = null;

  // GameDistribution / GameMonetize event flags
  private gdRewardedCompleted = false;
  private gmAdResumeResolver: (() => void) | null = null;

  /**
   * Why the last video ad didn't play ('adsDisabled', 'adblock', 'unfilled', 'adCooldown', 'other'),
   * or null after an ad played. Lets a game hide rewarded-ad buttons that can't work and tell the player why.
   */
  public lastAdError: string | null = null;

  /**
   * Whether the active portal supports rewarded video ads.
   * Games can hide rewarded ▶ AD buttons when this returns false (e.g. GameMonetize banner-only builds).
   */
  public get hasRewardedAds(): boolean {
    if (this.portal === 'gamemonetize') return false;
    if (this.portal === 'playgama') {
      return window.bridge?.advertisement?.isRewardedSupported !== false;
    }
    return true;
  }

  public async init(callbacks: PortalCallbacks = {}): Promise<PortalKind> {
    // Always merge callbacks so a later init({ onPause, onResume, onMute }) from main.ts
    // updates callbacks even if entry.ts already ran init() first.
    if (callbacks.onPause) this.callbacks.onPause = callbacks.onPause;
    if (callbacks.onResume) this.callbacks.onResume = callbacks.onResume;
    if (callbacks.onMute) this.callbacks.onMute = callbacks.onMute;

    if (this.initPromise) return this.initPromise;

    this.initPromise = this.detectAndInit();
    return this.initPromise;
  }

  private async detectAndInit(): Promise<PortalKind> {
    try {
      const cfg = window.__PORTAL_CONFIG__;

      if (window.CrazyGames?.SDK) {
        this.portal = 'crazygames';
        await window.CrazyGames.SDK.init?.();
      } else if (window.PokiSDK) {
        this.portal = 'poki';
        await window.PokiSDK.init?.();
      } else if (window.bridge?.initialize) {
        this.portal = 'playgama';
        await window.bridge.initialize();
        this.wirePlaygamaEvents();
      } else if (window.GD_OPTIONS || window.gdsdk) {
        this.portal = 'gamedistribution';
        this.wireGlobalEventBridge();
      } else if (window.GamePix) {
        this.portal = 'gamepix';
        this.wireGamePixEvents();
      } else if (window.LaggedAPI) {
        this.portal = 'lagged';
        const devId = cfg?.lagged?.devId ?? '';
        const pubId = cfg?.lagged?.publisherId ?? '';
        if (devId && pubId) {
          window.LaggedAPI.init?.(devId, pubId);
        }
      } else if (cfg?.portal === 'y8' || window.y8) {
        this.portal = 'y8';
        await this.initY8(cfg?.y8);
      } else if (window.SDK_OPTIONS || window.sdk?.showBanner) {
        this.portal = 'gamemonetize';
        this.wireGlobalEventBridge();
      } else {
        this.portal = 'standalone';
      }
    } catch {
      this.portal = 'standalone';
    }
    return this.portal;
  }

  private wirePlaygamaEvents(): void {
    const b = window.bridge;
    if (!b) return;
    try {
      b.advertisement?.on?.('interstitial_state_changed', (state) => {
        this.pgInterstitialHandler?.(state);
      });
      b.advertisement?.on?.('rewarded_state_changed', (state) => {
        this.pgRewardedHandler?.(state);
      });
      b.game?.on?.('visibility_state_changed', (state) => {
        if (state === 'hidden') {
          this.callbacks.onPause?.();
          this.callbacks.onMute?.(true);
        } else if (state === 'visible') {
          this.callbacks.onMute?.(false);
          this.callbacks.onResume?.();
        }
      });
    } catch {
      // Ignore if mock/partial bridge
    }
  }

  private wireGamePixEvents(): void {
    const gp = window.GamePix;
    if (!gp) return;
    try {
      if (!gp.on) gp.on = {};
      gp.on.pause = () => this.callbacks.onPause?.();
      gp.on.resume = () => this.callbacks.onResume?.();
      gp.on.soundOff = () => this.callbacks.onMute?.(true);
      gp.on.soundOn = () => this.callbacks.onMute?.(false);
    } catch {
      // Ignore read-only properties on some SDK builds
    }
  }

  private wireGlobalEventBridge(): void {
    const handle = (_portal: string, event: { name?: string }) => {
      switch (event?.name) {
        case 'SDK_GAME_PAUSE':
          this.callbacks.onPause?.();
          this.callbacks.onMute?.(true);
          break;
        case 'SDK_GAME_START':
          this.callbacks.onMute?.(false);
          this.callbacks.onResume?.();
          if (this.gmAdResumeResolver) {
            const done = this.gmAdResumeResolver;
            this.gmAdResumeResolver = null;
            done();
          }
          break;
        case 'SDK_READY':
          if (_portal === 'gamedistribution') {
            try {
              void window.gdsdk?.preloadAd?.('rewarded')?.catch?.(() => undefined);
            } catch {
              // Ignore
            }
          }
          break;
        case 'SDK_REWARDED_WATCH_COMPLETE':
          this.gdRewardedCompleted = true;
          break;
      }
    };

    window.__PORTAL_SDK_EVENT_HANDLER__ = handle;
    if (Array.isArray(window.__PORTAL_EVENTS__)) {
      for (const [p, ev] of window.__PORTAL_EVENTS__) handle(p, ev);
      window.__PORTAL_EVENTS__.length = 0;
    }
  }

  private async initY8(cfg?: { appId?: string; gameId?: string }): Promise<void> {
    await new Promise<void>((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve();
      };
      const timer = window.setTimeout(finish, 3000);

      const onReady = () => {
        try {
          const instance = window.y8?.sdk?.() ?? null;
          this.y8Sdk = instance;
          if (instance && cfg?.appId && cfg?.gameId) {
            instance.init?.(
              { appId: cfg.appId, autoLogin: true },
              { gameId: cfg.gameId, preloadAdBreaks: 'auto', sound: 'on' },
            );
          }
        } catch {
          // Ignore init errors in local preview
        }
        finish();
      };

      window.addEventListener('y8sdk.ready', onReady, { once: true });
      if (window.y8?.emitReadyEvent) {
        try {
          window.y8.emitReadyEvent();
        } catch {
          // Wait for event or timeout
        }
      }
    });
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
      window.bridge?.platform?.sendMessage?.('game_ready');
      window.GamePix?.game?.gameLoaded?.(() => undefined);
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
      window.bridge?.platform?.sendMessage?.('gameplay_started');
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
      window.bridge?.platform?.sendMessage?.('gameplay_stopped');
    } catch {
      // Ignore
    }
  }

  public happyTime(): void {
    try {
      window.CrazyGames?.SDK?.game?.happytime?.();
      window.GamePix?.happyMoment?.();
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
    if (cleanScore <= 0) return false;

    if (this.portal === 'gamepix' && window.GamePix?.updateScore) {
      try {
        window.GamePix.updateScore(cleanScore);
        return true;
      } catch {
        return false;
      }
    }

    const submitFn = window.CrazyGames?.SDK?.leaderboard?.submitScore;
    if (!submitFn) return false;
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
      } else if (this.portal === 'playgama' && window.bridge?.advertisement?.showInterstitial) {
        if (window.bridge.advertisement.isInterstitialSupported === false) return;
        await new Promise<void>((resolve) => {
          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            window.clearTimeout(loadWatchdog);
            this.pgInterstitialHandler = null;
            end();
            resolve();
          };
          const loadWatchdog = window.setTimeout(finish, 8000);
          this.pgInterstitialHandler = (state) => {
            if (state === 'opened') {
              window.clearTimeout(loadWatchdog);
              begin();
            } else if (state === 'closed' || state === 'failed') {
              finish();
            }
          };
          try {
            window.bridge!.advertisement!.showInterstitial!();
          } catch {
            finish();
          }
        });
      } else if (this.portal === 'gamedistribution' && window.gdsdk?.showAd) {
        try {
          await window.gdsdk.showAd();
        } finally {
          end();
        }
      } else if (this.portal === 'gamepix' && window.GamePix?.interstitialAd) {
        begin();
        try {
          await window.GamePix.interstitialAd();
        } finally {
          end();
        }
      } else if (this.portal === 'lagged' && window.LaggedAPI?.APIAds?.show) {
        begin();
        await new Promise<void>((resolve) => {
          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            end();
            resolve();
          };
          try {
            window.LaggedAPI!.APIAds!.show!(finish);
          } catch {
            finish();
          }
        });
      } else if (this.portal === 'y8' && this.y8Sdk?.showAd) {
        await new Promise<void>((resolve) => {
          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            end();
            resolve();
          };
          try {
            const ret = this.y8Sdk!.showAd!({
              type: 'next',
              name: 'midgame',
              beforeAd: begin,
              afterAd: end,
              adBreakDone: finish,
            });
            if (ret && typeof ret.catch === 'function') ret.catch(finish);
          } catch {
            finish();
          }
        });
      } else if (this.portal === 'gamemonetize' && window.sdk?.showBanner) {
        await new Promise<void>((resolve) => {
          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            window.clearTimeout(fallbackTimer);
            this.gmAdResumeResolver = null;
            end();
            resolve();
          };
          this.gmAdResumeResolver = finish;
          // GameMonetize fires SDK_GAME_START if an ad showed, or nothing if frequency-capped.
          const fallbackTimer = window.setTimeout(finish, 4000);
          try {
            window.sdk!.showBanner!();
          } catch {
            finish();
          }
        });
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
        this.lastAdError = granted ? null : 'unfilled';
        end();
        return Boolean(granted);
      }

      if (this.portal === 'playgama' && window.bridge?.advertisement?.showRewarded) {
        if (window.bridge.advertisement.isRewardedSupported === false) {
          this.lastAdError = 'adsDisabled';
          return false;
        }
        return await new Promise<boolean>((resolve) => {
          let settled = false;
          let rewarded = false;
          const finish = (ok: boolean) => {
            if (settled) return;
            settled = true;
            window.clearTimeout(loadWatchdog);
            this.pgRewardedHandler = null;
            this.lastAdError = ok ? null : 'unfilled';
            end();
            resolve(ok);
          };
          const loadWatchdog = window.setTimeout(() => finish(false), 8000);
          this.pgRewardedHandler = (state) => {
            if (state === 'opened') {
              window.clearTimeout(loadWatchdog);
              begin();
            } else if (state === 'rewarded') {
              rewarded = true;
            } else if (state === 'closed') {
              finish(rewarded);
            } else if (state === 'failed') {
              finish(false);
            }
          };
          try {
            window.bridge!.advertisement!.showRewarded!();
          } catch {
            finish(false);
          }
        });
      }

      if (this.portal === 'gamedistribution' && window.gdsdk?.showAd) {
        this.gdRewardedCompleted = false;
        try {
          await window.gdsdk.showAd('rewarded');
          // Per GD rules, only grant the reward if SDK_REWARDED_WATCH_COMPLETE fired (not on early close).
          const ok = this.gdRewardedCompleted;
          this.lastAdError = ok ? null : 'unfilled';
          end();
          // Preload the next rewarded ad in the background.
          try {
            void window.gdsdk.preloadAd?.('rewarded')?.catch?.(() => undefined);
          } catch {
            // Ignore
          }
          return ok;
        } catch {
          this.lastAdError = 'unfilled';
          end();
          return false;
        }
      }

      if (this.portal === 'gamepix' && window.GamePix?.rewardAd) {
        begin();
        try {
          const res = await window.GamePix.rewardAd();
          const ok = Boolean(res && res.success);
          this.lastAdError = ok ? null : 'unfilled';
          end();
          return ok;
        } catch {
          this.lastAdError = 'unfilled';
          end();
          return false;
        }
      }

      if (this.portal === 'lagged' && window.LaggedAPI?.GEvents?.reward) {
        return await new Promise<boolean>((resolve) => {
          let settled = false;
          const finish = (ok: boolean) => {
            if (settled) return;
            settled = true;
            this.lastAdError = ok ? null : 'unfilled';
            end();
            resolve(ok);
          };
          try {
            window.LaggedAPI!.GEvents!.reward!(
              (canShow, showAdFn) => {
                if (canShow && typeof showAdFn === 'function') {
                  begin();
                  showAdFn();
                } else {
                  finish(false);
                }
              },
              (ok) => finish(Boolean(ok)),
            );
          } catch {
            finish(false);
          }
        });
      }

      if (this.portal === 'y8' && this.y8Sdk?.showAd) {
        return await new Promise<boolean>((resolve) => {
          let settled = false;
          let granted = false;
          const finish = (ok: boolean) => {
            if (settled) return;
            settled = true;
            this.lastAdError = ok ? null : 'unfilled';
            end();
            resolve(ok);
          };
          try {
            const ret = this.y8Sdk!.showAd!({
              type: 'reward',
              name: 'rewarded',
              beforeAd: begin,
              afterAd: end,
              beforeReward: (showAdFn) => showAdFn(),
              adViewed: () => {
                granted = true;
              },
              adDismissed: () => {
                granted = false;
              },
              adBreakDone: (info) => {
                if (info?.breakStatus === 'viewed') granted = true;
                finish(granted);
              },
            });
            if (ret && typeof ret.catch === 'function') ret.catch(() => finish(false));
          } catch {
            finish(false);
          }
        });
      }

      if (this.portal === 'gamemonetize') {
        this.lastAdError = 'adsDisabled';
        return false;
      }

      // In standalone local dev, grant reward immediately for testing UX
      return true;
    } catch {
      this.lastAdError = 'other';
      end();
      return false;
    }
  }
}

export const portalSdk = new PortalSDKBridge();
