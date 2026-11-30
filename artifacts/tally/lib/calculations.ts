import { DEFAULT_SETTINGS, Habit, HabitLog, Period, Progress, Settings, Stats } from './types';

// Local calendar arithmetic deliberately uses noon and setDate, never 24-hour
// millisecond steps or toISOString. Australian DST days are not always 24 hours.
export function parseDate(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Use a date in YYYY-MM-DD format.');
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day, 12);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day)
    throw new Error('That calendar date does not exist.');
  return date;
}
export function dateKey(date: Date): string {
  return `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function addDays(value: string, amount: number): string {
  const date = parseDate(value);
  date.setDate(date.getDate() + amount);
  return dateKey(date);
}
// Date-only ordinals, not elapsed local milliseconds (DST can shorten a day).
export function daysBetween(start: string, end: string): number {
  const a = parseDate(start), b = parseDate(end);
  const ordinal = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
  return ordinal(b) - ordinal(a);
}
export function effectiveDate(now = new Date(), dayEndsAt = 0): string {
  const key = dateKey(now);
  return now.getHours() * 60 + now.getMinutes() < dayEndsAt ? addDays(key, -1) : key;
}
export function periodBounds(date: string, period: Period, weekStartsOn = 1): { start: string; end: string } {
  const d = parseDate(date);
  if (period === 'daily') return { start: date, end: date };
  if (period === 'weekly') {
    const start = addDays(date, -((d.getDay() - weekStartsOn + 7) % 7));
    return { start, end: addDays(start, 6) };
  }
  if (period === 'monthly') {
    return { start: dateKey(new Date(d.getFullYear(), d.getMonth(), 1, 12)),
      end: dateKey(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)) };
  }
  return { start: `${d.getFullYear()}-01-01`, end: `${d.getFullYear()}-12-31` };
}
export function isInactive(habit: Habit, date: string): boolean {
  return (habit.inactivePeriods ?? []).some(p => p.start <= date && (p.end === null || date < p.end));
}
export function inactiveBetween(habit: Habit, start: string, end: string): boolean {
  if (end < start) return false;
  return (habit.inactivePeriods ?? []).some(p => p.start <= end && (p.end === null || p.end > start) && (p.end === null || p.end > p.start));
}
export function isScheduled(habit: Habit, date: string): boolean {
  return date >= habit.startDate && !isInactive(habit, date) && (habit.period !== 'daily' || habit.days.includes(parseDate(date).getDay()));
}
export function defaultIncrement(target: number, unit: string): number {
  return ['minutes', 'hours'].includes(unit) ? target / 4 : 1;
}
// Completion belongs to the whole non-daily period, while amounts keep their
// original dates. A paused/skipped period cannot earn retrospective completion.
function completedPeriod(habit: Habit, start: string, end: string, amount: number, skipped: boolean, today: string): boolean {
  if (habit.type === 'measure' || habit.period === 'daily' || skipped) return false;
  const cutoff = end < today ? end : today;
  if (inactiveBetween(habit, start > habit.startDate ? start : habit.startDate, cutoff)) return false;
  const total = Math.max(0, Math.round(amount * 1e8) / 1e8);
  return habit.type === 'build' ? total >= habit.target : end < today && total <= habit.target;
}
export function getProgress(habit: Habit, logs: HabitLog[], date: string, today: string, settings: Settings = DEFAULT_SETTINGS): Progress {
  if (habit.type === 'measure') {
    const entries = logs.filter(l => l.habitId === habit.id && l.date === date && isReading(l)).sort((a,b) => a.createdAt - b.createdAt);
    const scheduled = date <= today && isScheduled(habit, date);
    const total = scheduled && entries.length ? entries[entries.length - 1].amount : 0;
    return { start: date, end: date, total, ratio: 0, scheduled, skipped: false, ended: date < today,
      inactive: isInactive(habit, date), successful: false, status: isInactive(habit, date) ? 'inactive' : 'pending' };
  }
  const { start, end } = periodBounds(date, habit.period, settings.weekStartsOn);
  const cutoff = date < today ? date : today;
  const entries = logs.filter(l => l.habitId === habit.id && l.date >= start && l.date <= cutoff && l.date <= end && l.date >= habit.startDate && !isInactive(habit, l.date));
  const total = Math.max(0, Math.round(entries.reduce((n, l) => n + l.amount, 0) * 1e8) / 1e8);
  const skipped = entries.some(l => l.skipped);
  const scheduled = isScheduled(habit, date);
  const ended = date < today ? end <= date : end < today;
  const inactive = inactiveBetween(habit, start > habit.startDate ? start : habit.startDate, end < cutoff ? end : cutoff);
  const periodEntries = habit.period === 'daily' ? [] : logs.filter(l => l.habitId === habit.id && l.date >= start && l.date <= end && l.date <= today && l.date >= habit.startDate && !isInactive(habit, l.date));
  const wholePeriodComplete = completedPeriod(habit, start, end, periodEntries.reduce((n, l) => n + l.amount, 0), periodEntries.some(l => l.skipped), today);
  const successful = scheduled && !skipped && !inactive && (wholePeriodComplete || (habit.type === 'build' ? total >= habit.target : ended && total <= habit.target));
  const ratio = habit.type === 'limit'
    ? (total <= habit.target ? 1 : 0)
    : wholePeriodComplete ? 1 : Math.min(1, total / habit.target);
  const status: Progress['status'] = inactive ? 'inactive' : skipped ? 'skipped' : successful ? 'complete'
    : habit.type === 'limit' ? total > habit.target ? 'over' : 'pending'
    : total > 0 ? 'partial' : ended ? 'missed' : 'pending';
  return { start, end, total, ratio, scheduled, skipped, ended, inactive, successful, status };
}
// Single chronological pass: snapshots are exactly streakAsOf for each day.
// A partial week/month/year intersecting a pause is neutral too: a shortened
// period must not be scored as a full-period failure or artificial limit win.
function scanHistory(habit: Habit, logs: HabitLog[], date: string, today: string, settings: Settings): Stats {
  parseDate(date); parseDate(today);
  const cutoff = date < today ? date : today;
  if (habit.type === 'measure') return { currentStreak: 0, bestStreak: 0, completionRate: 0, successes: 0, eligiblePeriods: 0,
    allTimeTotal: logs.filter(l => l.habitId === habit.id && l.date >= habit.startDate && l.date <= cutoff && isReading(l)).length };
  const byDay = new Map<string, HabitLog[]>();
  const byPeriod = new Map<string, { amount: number; skipped: boolean }>();
  for (const log of logs) {
    if (log.habitId !== habit.id || log.date < habit.startDate || log.date > today) continue;
    if (habit.period !== 'daily' && !isInactive(habit, log.date)) {
      const key = periodBounds(log.date, habit.period, settings.weekStartsOn).start;
      const summary = byPeriod.get(key) ?? { amount: 0, skipped: false };
      summary.amount += log.amount; summary.skipped ||= log.skipped;
      byPeriod.set(key, summary);
    }
    if (log.date > cutoff) continue;
    const entries = byDay.get(log.date) ?? [];
    entries.push(log); byDay.set(log.date, entries);
  }
  let run = 0, best = 0, successes = 0, eligible = 0;
  let periodStart = '', periodEnd = '', base = 0, amount = 0, skipped = false, inactive = false;
  let wholePeriodComplete = false;
  for (let day = habit.startDate; day <= cutoff; day = addDays(day, 1)) {
    const bounds = periodBounds(day, habit.period, settings.weekStartsOn);
    if (bounds.start !== periodStart) {
      periodStart = bounds.start; periodEnd = bounds.end;
      base = run; amount = 0; skipped = false; inactive = false;
      const summary = byPeriod.get(periodStart);
      wholePeriodComplete = completedPeriod(habit, periodStart, periodEnd, summary?.amount ?? 0, summary?.skipped ?? false, today);
    }
    const paused = isInactive(habit, day);
    inactive ||= paused;
    for (const entry of byDay.get(day) ?? []) {
      if (!paused) { amount += entry.amount; skipped ||= entry.skipped; }
    }
    const total = Math.max(0, Math.round(amount * 1e8) / 1e8);
    const ended = day < today ? periodEnd <= day : periodEnd < today;
    const neutral = inactive || skipped || !isScheduled(habit, day);
    const successful = !neutral && (wholePeriodComplete || (habit.type === 'build' ? total >= habit.target : ended && total <= habit.target));
    run = neutral ? base : successful ? base + 1 : ended ? 0 : base;
    best = Math.max(best, run);
    if (day === periodEnd || day === cutoff) {
      if (!neutral && (successful || ended)) {
        eligible++; if (successful) successes++;
      }
    }
  }
  return { currentStreak: run, bestStreak: best, successes, eligiblePeriods: eligible,
    completionRate: eligible ? successes / eligible : 0,
    allTimeTotal: Math.max(0, Math.round(logs.filter(l => l.habitId === habit.id && l.date >= habit.startDate && l.date <= cutoff).reduce((s, l) => s + l.amount, 0) * 1e8) / 1e8) };
}
export function streakAsOf(habit: Habit, date: string, logs: HabitLog[], today: string, settings: Settings = DEFAULT_SETTINGS): number {
  return scanHistory(habit, logs, date, today, settings).currentStreak;
}
export function getStats(habit: Habit, logs: HabitLog[], today: string, settings: Settings = DEFAULT_SETTINGS, date = today): Stats {
  return scanHistory(habit, logs, date, today, settings);
}
export function dailyCompletion(habits: Habit[], logs: HabitLog[], date: string, today: string, settings: Settings = DEFAULT_SETTINGS): { completed: number; total: number; percent: number } {
  const active = habits.filter(h => h.type !== 'measure' && isScheduled(h, date));
  const progresses = active.map(h => getProgress(h, logs, date, today, settings)).filter(p => !p.skipped && !p.inactive);
  const completed = progresses.filter(p => p.successful).length;
  return { completed, total: progresses.length, percent: progresses.length ? Math.round(100 * completed / progresses.length) : 0 };
}
export function completionLevel(habits: Habit[], logs: HabitLog[], date: string, today: string, settings: Settings = DEFAULT_SETTINGS): 'none' | 'partial' | 'complete' {
  if (date > today) return 'none';
  const progress = habits.filter(h => h.type !== 'measure' && isScheduled(h, date)).map(h => getProgress(h, logs, date, today, settings))
    .filter(p => !p.skipped && !p.inactive);
  if (!progress.length) return 'none';
  if (progress.every(p => p.successful)) return 'complete';
  return progress.some(p => p.successful || p.total > 0) ? 'partial' : 'none';
}
export function validateHabit(input: Pick<Habit, 'name' | 'target' | 'increment' | 'unit' | 'period' | 'days' | 'startDate' | 'startTime' | 'type' | 'timeOfDay'>): void {
  if (input.startTime != null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.startTime)) throw new Error('Choose a valid start time.');
  if (!input.name.trim()) throw new Error('Give your habit a name.');
  if (!Number.isFinite(input.target) || input.target < 0 || (input.type === 'build' && input.target === 0)) throw new Error('Enter a positive goal, or a zero-or-higher limit.');
  if (!Number.isFinite(input.increment) || input.increment <= 0) throw new Error('The increment must be greater than zero.');
  if (!input.unit.trim()) throw new Error('Enter a unit.');
  if (!['build', 'limit', 'measure'].includes(input.type)) throw new Error('Choose build, limit or measure.');
  if (input.type === 'measure' && input.period !== 'daily') throw new Error('Measure habits record daily readings, without a goal period.');
  if (!['daily', 'weekly', 'monthly', 'yearly'].includes(input.period)) throw new Error('Choose a valid period.');
  if (!['Morning', 'Afternoon', 'Evening', 'Anytime'].includes(input.timeOfDay)) throw new Error('Choose a time of day.');
  if (input.period === 'daily' && (!input.days.length || input.days.some(d => !Number.isInteger(d) || d < 0 || d > 6))) throw new Error('Choose at least one weekday.');
  parseDate(input.startDate);
}

export function isReading(log: HabitLog): boolean {
  return !log.skipped && Number.isFinite(log.amount) && log.reading !== false && (log.reading === true || log.amount !== 0);
}
