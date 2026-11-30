import { AppData, Habit, HabitLog, Progress, Settings } from './types';
import { addDays, dateKey, getProgress, isReading, isScheduled, parseDate, periodBounds } from './calculations';
import { quitCheckInStatus } from './quitCheckIns';
import type { QuitData, QuitTracker } from './quitTypes';
import { dailyMoodSummaries } from './moodSummary';

export interface ReportDay {
  date: string; value: number | null; ratio: number | null;
  status: Progress['status'] | 'recorded' | 'unlogged' | 'unscheduled';
  completed: boolean; eligible: boolean;
}
export interface SeriesPoint { date: string; value: number | null }
/** Report trend values are percentages (0–100), not fractions (0–1). */
export function trendChartSeries(points: readonly SeriesPoint[]): Array<SeriesPoint & { average: null }> {
  return points.map(({ date, value }) => ({ date, value, average: null }));
}
/** Calendar shading needs a fraction; overall report values are percentages. */
export function completionHeatmapLevel(value: number | null): number | null {
  return value === null ? null : Math.max(0, Math.min(1, value / 100));
}
function dates(start: string, end: string): string[] {
  parseDate(start); parseDate(end);
  const result: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) result.push(d);
  return result;
}
export function measurementSeries(habit: Habit, logs: HabitLog[], start: string, end: string): Array<SeriesPoint & { average: number | null }> {
  const last = new Map<string, HabitLog>();
  for (const log of logs) {
    if (log.habitId !== habit.id || !isReading(log) || !isScheduled(habit, log.date)) continue;
    const old = last.get(log.date);
    if (!old || old.createdAt <= log.createdAt) last.set(log.date, log);
  }
  return dates(start, end).map(date => {
    const window = dates(addDays(date, -6), date).map(d => last.get(d)?.amount).filter((n): n is number => n !== undefined);
    return { date, value: last.get(date)?.amount ?? null, average: window.length ? window.reduce((a,b) => a+b, 0) / window.length : null };
  });
}
export function habitDays(habit: Habit, logs: HabitLog[], start: string, end: string, today: string, settings: Settings): ReportDay[] {
  logs = logs.filter(l => l.habitId === habit.id);
  const readings = habit.type === 'measure' ? new Map(measurementSeries(habit, logs, start, end).map(p => [p.date, p.value])) : null;
  return dates(start, end).map(date => {
    if (date > today || !isScheduled(habit, date)) return { date, value: null, ratio: null, status: 'unscheduled', completed: false, eligible: false };
    if (readings) {
      const value = readings.get(date) ?? null;
      return { date, value, ratio: null, status: value === null ? 'unlogged' : 'recorded', completed: false, eligible: false };
    }
    const snapshot = getProgress(habit, logs, date, today, settings);
    // Score a goal PERIOD at its endpoint, not a shortened slice on each historical day.
    const endpoint = snapshot.end < today ? snapshot.end : today;
    const whole = getProgress(habit, logs, endpoint, today, settings);
    if (whole.inactive || whole.skipped) return { date, value: snapshot.total, ratio: null, status: whole.inactive ? 'inactive' : 'skipped', completed: false, eligible: false };
    const eligible = whole.ended || whole.successful;
    const status = whole.successful ? 'complete' : whole.ended ? habit.type === 'limit' ? 'over' : snapshot.total > 0 ? 'partial' : 'missed' : snapshot.status;
    return { date, value: snapshot.total, ratio: whole.successful ? 1 : habit.type === 'limit' ? (whole.ended ? 0 : null) : snapshot.ratio,
      status, completed: whole.successful, eligible };
  });
}
export function completionRates(habit: Habit, logs: HabitLog[], today: string, settings: Settings): Array<{ days: number; rate: number | null; successes: number; eligiblePeriods: number }> {
  return [7,30,90,365].map(days => {
    if (habit.type === 'measure') return { days, rate: null, successes: 0, eligiblePeriods: 0 };
    const start = addDays(today, -(days - 1));
    const seen = new Set<string>();
    let successes = 0, eligiblePeriods = 0;
    for (const d of dates(start > habit.startDate ? start : habit.startDate, today)) {
      const bounds = periodBounds(d, habit.period, settings.weekStartsOn);
      if (seen.has(bounds.start)) continue;
      seen.add(bounds.start);
      const endpoint = bounds.end < today ? bounds.end : today;
      const p = getProgress(habit, logs, endpoint, today, settings);
      if (!p.scheduled || p.inactive || p.skipped || (!p.ended && !p.successful)) continue;
      eligiblePeriods++; if (p.successful) successes++;
    }
    return { days, rate: eligiblePeriods ? successes / eligiblePeriods : null, successes, eligiblePeriods };
  });
}
export function bucketTotals(habit: Habit, logs: HabitLog[], start: string, end: string, granularity: 'daily' | 'weekly' | 'monthly', settings: Settings): SeriesPoint[] {
  const buckets = new Map<string, number[]>();
  for (const date of dates(start, end)) {
    const key = periodBounds(date, granularity, settings.weekStartsOn).start;
    if (!buckets.has(key)) buckets.set(key, []);
  }
  if (habit.type === 'measure') {
    for (const point of measurementSeries(habit, logs, start, end)) if (point.value !== null) buckets.get(periodBounds(point.date, granularity, settings.weekStartsOn).start)!.push(point.value);
  } else {
    for (const log of logs) {
      if (log.habitId !== habit.id || log.date < start || log.date > end || log.skipped) continue;
      buckets.get(periodBounds(log.date, granularity, settings.weekStartsOn).start)?.push(log.amount);
    }
  }
  return [...buckets].map(([date, values]) => ({
    date, value: habit.type === 'measure' ? values.length ? values.reduce((a,b) => a+b,0) / values.length : null : Math.max(0, Math.round(values.reduce((a,b) => a+b,0) * 1e8) / 1e8),
  }));
}
/** A quit score is a daily confirmation, never an inference from elapsed time. */
export function quitReportDays(tracker: QuitTracker, quit: QuitData, start: string, end: string, today: string, settings: Settings, now = Date.now()): ReportDay[] {
  const attempts = quit.attempts.filter(a => a.trackerId === tracker.id);
  const byDate = new Map<string, QuitData['checkIns']>();
  for (const record of quit.checkIns ?? []) {
    if (record.trackerId !== tracker.id) continue;
    byDate.set(record.date, [...(byDate.get(record.date) ?? []), record]);
  }
  // Archived trackers have no archive-date history. Retain their saved check-ins
  // without inventing unconfirmed days while the tracker was not on Today.
  const historicalTracker = tracker.archived ? { ...tracker, archived: false } : tracker;
  return dates(start, end).map(date => {
    const absent: ReportDay = { date, value: null, ratio: null, status: 'unscheduled', completed: false, eligible: false };
    if (date > today) return absent;
    const state = quitCheckInStatus({ attempts, checkIns: byDate.get(date) ?? [] }, historicalTracker, date, now, settings);
    if (!state.applicable || (tracker.archived && !state.record)) return absent;
    const completed = state.record?.refrained === true;
    if (date === today && state.locked && !completed) return absent;
    return { date, value: completed ? 1 : 0, ratio: completed ? 1 : 0,
      status: completed ? 'complete' : 'unlogged', completed, eligible: date < today || completed };
  });
}

export function overallDays(habits: Habit[], logs: HabitLog[], start: string, end: string, today: string, settings: Settings, quit?: QuitData, now = Date.now()): Array<SeriesPoint & { completed: number; total: number }> {
  const all = [
    ...habits.filter(h => h.type !== 'measure').map(h => habitDays(h, logs, start, end, today, settings)),
    ...(quit?.trackers.map(t => quitReportDays(t, quit, start, end, today, settings, now)) ?? []),
  ];
  return dates(start, end).map((date,index) => {
    const onDay = all.map(days => days[index]).filter(p => p.status !== 'unscheduled' && p.status !== 'skipped' && p.status !== 'inactive');
    const completed = onDay.filter(p => p.completed).length;
    return { date, value: onDay.length ? completed / onDay.length * 100 : null, completed, total: onDay.length };
  });
}
export function overallReport(habits: Habit[], logs: HabitLog[], today: string, settings: Settings, windowDays = 30, quit?: QuitData, now = Date.now()) {
  const start = addDays(today, -(windowDays - 1));
  // Include the preceding six calendar days so the first visible point also
  // represents a full seven-day window when earlier history exists.
  const days = overallDays(habits, logs, addDays(start, -6), today, today, settings, quit, now);
  const quitDays = new Map(quit?.trackers.map(t => [t.id, quitReportDays(t, quit, start, today, today, settings, now)]) ?? []);
  // Unfinished whole goal periods are not failures in weekday consistency.
  const scored = [...habits.filter(h => h.type !== 'measure').flatMap(h => habitDays(h,logs,start,today,today,settings)), ...[...quitDays.values()].flat()]
    .filter(d => d.date < today && d.eligible);
  const weekdays = Array.from({ length: 7 }, (_,weekday) => {
    const group = scored.filter(d => parseDate(d.date).getDay() === weekday);
    const completed = group.filter(d => d.completed).length, total = group.length;
    return { weekday, rate: total ? completed / total : null, completed, total };
  });
  const habitRanking = habits.filter(h => h.type !== 'measure').map(h => {
    const rate = completionRates(h, logs, today, settings).find(r => r.days === windowDays) ?? completionRates(h,logs,today,settings)[1];
    return { kind: 'habit' as const, habitId: h.id, name: h.name, rate: rate.rate, eligiblePeriods: rate.eligiblePeriods };
  });
  const ranking = [...habitRanking, ...(quit?.trackers.map(t => {
    const scored = (quitDays.get(t.id) ?? []).filter(d => d.eligible);
    const completed = scored.filter(d => d.completed).length;
    return { kind: 'quit' as const, habitId: t.id, name: t.name, rate: scored.length ? completed / scored.length : null, eligiblePeriods: scored.length };
  }) ?? [])].sort((a,b) => (b.rate ?? -1) - (a.rate ?? -1));
  const trend = days.map((day,index) => {
    const group = days.slice(Math.max(0,index-6),index+1);
    const total = group.reduce((n,d) => n+d.total,0), completed = group.reduce((n,d) => n+d.completed,0);
    return { date: day.date, value: total ? completed / total * 100 : null };
  }).slice(6);
  return { weekdays, ranking, trend };
}
export function moodComparisons(data: AppData, today: string) {
  const entries = dailyMoodSummaries(data.journal?.entries ?? []);
  return data.habits.filter(h => h.type !== 'measure').map(h => {
    const yes: number[] = [], no: number[] = [];
    for (const entry of entries) {
      if (entry.date > today || entry.mood === null) continue;
      const day = habitDays(h, data.logs, entry.date, entry.date, today, data.settings)[0];
      if (!day.eligible) continue;
      (day.completed ? yes : no).push(entry.mood);
    }
    const average = (values: number[]) => values.length ? values.reduce((a,b) => a+b,0) / values.length : null;
    return { habitId: h.id, name: h.name, completedAverage: average(yes), otherAverage: average(no), completedDays: yes.length, otherDays: no.length };
  });
}
