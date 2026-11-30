import { getProgress, getStats, isInactive } from './calculations';
import type { Habit, HabitLog, Settings } from './types';

// A deliberately small projection, never a habit/backup/journal serialisation.
export interface SharedSocialHabit {
  id: string; name: string; icon: string; color: string;
  type: 'build' | 'limit'; period: Habit['period'];
  progress: number; target: number; unit: string;
  currentStreak: number; bestStreak: number;
}
export interface SocialProjection {
  mode: 'summary' | 'habits';
  summary: { currentDailyStreak: number; bestDailyStreak: number; dailyHabitsShared: number };
  habits: SharedSocialHabit[];
}
export function buildSocialSharing(
  mode: 'summary' | 'habits', selectedIds: string[], habits: Habit[], logs: HabitLog[], settings: Settings, today: string,
): SocialProjection {
  const ids = new Set(selectedIds);
  const selected = habits.filter(h => ids.has(h.id) && !h.archived && h.type !== 'measure'
    && h.startDate <= today && !isInactive(h, today));
  let currentDailyStreak = 0, bestDailyStreak = 0, dailyHabitsShared = 0;
  const snapshots: SharedSocialHabit[] = [];
  for (const habit of selected) {
    const stats = getStats(habit, logs, today, settings);
    if (habit.period === 'daily') {
      dailyHabitsShared++;
      currentDailyStreak = Math.max(currentDailyStreak, stats.currentStreak);
      bestDailyStreak = Math.max(bestDailyStreak, stats.bestStreak);
    }
    if (mode === 'habits') {
      const progress = getProgress(habit, logs, today, today, settings);
      snapshots.push({
        id: habit.id, name: habit.name, icon: habit.icon, color: habit.color,
        type: habit.type as 'build' | 'limit', period: habit.period,
        progress: progress.total, target: habit.target, unit: habit.unit,
        currentStreak: stats.currentStreak, bestStreak: stats.bestStreak,
      });
    }
  }
  return { mode, summary: { currentDailyStreak, bestDailyStreak, dailyHabitsShared }, habits: snapshots };
}
