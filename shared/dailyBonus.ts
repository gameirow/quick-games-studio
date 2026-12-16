/**
 * 7-Day Escalating Daily Login Bonus engine for D1–D7 retention.
 * Uses UTC dates to match the studio's Daily Seed leaderboard rollover.
 */

import { getUtcDateKey } from './leaderboard';

export interface DailyBonusRecord {
  dailyStreak: number;
  lastDailyClaim: string;
}

export interface DailyRewardTier {
  day: number;
  amount: number;
  label: string;
  jackpot?: boolean;
}

export const DAILY_REWARD_LADDER: DailyRewardTier[] = [
  { day: 1, amount: 50, label: 'Day 1' },
  { day: 2, amount: 80, label: 'Day 2' },
  { day: 3, amount: 120, label: 'Day 3' },
  { day: 4, amount: 160, label: 'Day 4' },
  { day: 5, amount: 220, label: 'Day 5' },
  { day: 6, amount: 300, label: 'Day 6' },
  { day: 7, amount: 500, label: 'Day 7', jackpot: true },
];

function utcDateToDayNum(key: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const [y, m, d] = key.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

export interface DailyBonusStatus {
  canClaim: boolean;
  /** 1..7: the day the player will claim next (or just claimed today) */
  activeDay: number;
  /** How many days have been completed in the current cycle (0..7) */
  completedDays: number;
  todayReward: DailyRewardTier;
  todayKey: string;
}

export function getDailyBonusStatus(rec: DailyBonusRecord, todayKey = getUtcDateKey()): DailyBonusStatus {
  const todayNum = utcDateToDayNum(todayKey)!;
  const lastNum = utcDateToDayNum(rec.lastDailyClaim);
  const rawStreak = Math.max(0, Math.floor(rec.dailyStreak || 0));

  if (lastNum !== null) {
    const diff = todayNum - lastNum;
    if (diff <= 0) {
      // Already claimed today
      const completed = Math.max(1, Math.min(7, rawStreak));
      return {
        canClaim: false,
        activeDay: completed,
        completedDays: completed,
        todayReward: DAILY_REWARD_LADDER[completed - 1],
        todayKey,
      };
    }
    if (diff === 1) {
      // Consecutive day! Advance streak (wrapping 7 -> 1)
      const nextDay = rawStreak >= 7 ? 1 : rawStreak + 1;
      return {
        canClaim: true,
        activeDay: nextDay,
        completedDays: nextDay - 1,
        todayReward: DAILY_REWARD_LADDER[nextDay - 1],
        todayKey,
      };
    }
  }

  // First visit or missed a day -> Day 1 ready to claim
  return {
    canClaim: true,
    activeDay: 1,
    completedDays: 0,
    todayReward: DAILY_REWARD_LADDER[0],
    todayKey,
  };
}

export function claimDailyBonus(
  rec: DailyBonusRecord,
  todayKey = getUtcDateKey(),
): { claimed: boolean; day: number; amount: number; dailyStreak: number; lastDailyClaim: string } {
  const status = getDailyBonusStatus(rec, todayKey);
  if (!status.canClaim) {
    return {
      claimed: false,
      day: status.activeDay,
      amount: 0,
      dailyStreak: rec.dailyStreak,
      lastDailyClaim: rec.lastDailyClaim,
    };
  }
  return {
    claimed: true,
    day: status.activeDay,
    amount: status.todayReward.amount,
    dailyStreak: status.activeDay,
    lastDailyClaim: todayKey,
  };
}
