-- One row per player per board. period is 'all' or a weekly key like 'w2026-12-07'
-- (weeks start Monday 09:00 UTC, the same moment CrazyGames resets its own leaderboard season).
CREATE TABLE IF NOT EXISTS scores (
  game       TEXT    NOT NULL,
  period     TEXT    NOT NULL,
  player     TEXT    NOT NULL, -- 'c:<CrazyGames userId>' or 'g:<hash of guest id>'
  name       TEXT    NOT NULL,
  score      INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (game, period, player)
);
CREATE INDEX IF NOT EXISTS scores_rank ON scores (game, period, score DESC);

-- Running count of players per score bucket (bucket = floor(sqrt(score))), per board.
-- Gives totals and far-down ranks without scanning the scores table.
CREATE TABLE IF NOT EXISTS hist (
  game   TEXT    NOT NULL,
  period TEXT    NOT NULL,
  bucket INTEGER NOT NULL,
  n      INTEGER NOT NULL,
  PRIMARY KEY (game, period, bucket)
);
