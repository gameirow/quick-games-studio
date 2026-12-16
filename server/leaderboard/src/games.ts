/**
 * Games this Worker accepts scores for. Unknown slugs are refused, so nobody can fill the
 * database with made-up boards. Add a game here and redeploy.
 */
export interface GameConfig {
  /** Highest score that is physically possible (anything above is refused). */
  maxScore: number;
  /** Unit shown on the board, e.g. "m". */
  unit: string;
  /**
   * Name of the wrangler variable holding the game's ID from the CrazyGames Developer Portal
   * (shown below the game name). Signed-in players' tokens must carry this ID. While the variable
   * is unset, tokens are ignored and everyone plays as a guest.
   */
  cgGameIdVar: string;
  /** Name of the secret holding the CrazyGames Leaderboard API key, if the game is invited. */
  cgLeaderboardKeySecret?: string;
}

export const GAMES: Record<string, GameConfig> = {
  'yeet-and-upgrade': {
    // Measured with games/yeet-and-upgrade/scripts/maxdist.ts (2026-12-10, promotions update): top
    // title (CEO), every upgrade maxed incl. Coffee Burst / Golden Parachute / Bubble Wrap, best
    // distance perks, perfect launch, space gravity past 12,500 m, every ride and launcher
    // and character (launchers + upgrades update, ~11,600 flights each) -> best 25,727 m
    // (Skateboard + Rocket Elevator; median 17,050 m). Runs also stop after 150 s. Re-run that script and raise this if upgrades,
    // titles or physics change. (Before promotions: best 9,130 m, cap 15,000.)
    maxScore: 35_000,
    unit: 'm',
    cgGameIdVar: 'CG_GAME_ID_YEET',
    cgLeaderboardKeySecret: 'CG_LB_KEY_YEET',
  },
  'chomp-crown': {
    maxScore: 50_000,
    unit: 'pts',
    cgGameIdVar: 'CG_GAME_ID_CHOMP',
    cgLeaderboardKeySecret: 'CG_LB_KEY_CHOMP',
  },
  'neon-vine': {
    maxScore: 50_000,
    unit: 'pts',
    cgGameIdVar: 'CG_GAME_ID_NEON',
    cgLeaderboardKeySecret: 'CG_LB_KEY_NEON',
  },
};
