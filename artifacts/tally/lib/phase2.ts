import { AppData, Habit, Progress, Reminder, ReminderInput, TimerSession } from './types';
import { addDays, dateKey, daysBetween, effectiveDate, getProgress, isScheduled, parseDate, periodBounds } from './calculations';

export function timeUnit(unit: string): 'minutes' | 'hours' | null {
  const u = unit.trim().toLowerCase();
  return ['minute', 'minutes', 'min', 'mins'].includes(u) ? 'minutes'
    : ['hour', 'hours', 'hr', 'hrs', 'h'].includes(u) ? 'hours' : null;
}
export function periodLabel(habit: Habit, progress: Progress, date: string): string | null {
  if (habit.period === 'daily') return null;
  const period = habit.period === 'weekly' ? 'week' : habit.period === 'monthly' ? 'month' : 'year';
  if (progress.inactive) return 'Paused period';
  if (progress.skipped) return 'Skipped';
  if (progress.successful) return `Done this ${period}`;
  // Include the selected day: Thursday through Sunday offers four days.
  const left = Math.max(0, daysBetween(date, progress.end) + 1);
  return `${left} ${left === 1 ? 'day' : 'days'} left`;
}
export function timerElapsed(timer: TimerSession, now: number): number {
  const total = timer.accumulatedMs + (timer.state === 'running' && timer.resumedAt !== null ? Math.max(0, now - timer.resumedAt) : 0);
  return timer.mode === 'countdown' ? Math.min(timer.durationMs, total) : total;
}
export function timerAmount(timer: TimerSession, now: number): number {
  const divisor = timeUnit(timer.unit) === 'hours' ? 3600000 : 60000;
  return Math.round(timerElapsed(timer, now) / divisor * 10000) / 10000;
}
export function pauseTimer(timer: TimerSession, now: number, review = false): TimerSession {
  return { ...timer, accumulatedMs: timerElapsed(timer, now), resumedAt: null, state: review ? 'review' : 'paused' };
}
export function resumeTimer(timer: TimerSession, now: number): TimerSession {
  if (timer.state === 'review') throw new Error('Save or discard this finished timer before starting another.');
  if (timer.state === 'running') return timer;
  if (timer.mode === 'countdown' && timer.accumulatedMs >= timer.durationMs) return { ...timer, state: 'review' };
  return { ...timer, resumedAt: now, state: 'running' };
}
export function timerDeadline(timer: TimerSession): number | null {
  return timer.mode === 'countdown' && timer.state === 'running' && timer.resumedAt !== null
    ? timer.resumedAt + Math.max(0, timer.durationMs - timer.accumulatedMs) : null;
}
export function finishTimerData(before: AppData, amount: number, note: string, now: number): AppData {
  const timer = before.timer;
  if (!timer || timer.state !== 'review') throw new Error('Finish the timer before saving its time.');
  const habit = before.habits.find(h => h.id === timer.habitId);
  if (!habit) throw new Error('This habit no longer exists.');
  parseDate(timer.date);
  if (timer.date > effectiveDate(new Date(now), before.settings.dayEndsAt) || !isScheduled(habit, timer.date))
    throw new Error('The timer date is no longer active for this habit.');
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Enter a positive amount to save, or discard the timer.');
  const { start, end } = periodBounds(timer.date, habit.period, before.settings.weekStartsOn);
  const logs = before.logs.map(l => l.habitId === habit.id && l.date >= start && l.date <= end ? { ...l, skipped: false } : l);
  logs.push({ id: `timer-${timer.id}`, habitId: habit.id, date: timer.date, amount, note: note.trim(), skipped: false, createdAt: now, ...(habit.type === 'measure' ? { reading: true } : {}) });
  return { ...before, logs, timer: null };
}
export function validateReminder(input: ReminderInput): void {
  if (!['fixed', 'interval'].includes(input.kind)) throw new Error('Choose a reminder type.');
  if (!input.days.length || new Set(input.days).size !== input.days.length || input.days.some(d => !Number.isInteger(d) || d < 0 || d > 6))
    throw new Error('Choose at least one valid weekday.');
  const minute = (n: number) => Number.isInteger(n) && n >= 0 && n < 1440;
  if (input.kind === 'fixed' && !minute(input.time)) throw new Error('Use a time between 00:00 and 23:59.');
  if (input.kind === 'interval' && (!minute(input.from) || !minute(input.to) || input.to < input.from || !Number.isInteger(input.every) || input.every < 1))
    throw new Error('Choose an end time on or after the start and an interval of at least one minute.');
}
export interface PlannedReminder { id: string; reminderId: string; habitId: string; at: number; title: string }
export function planReminders(data: AppData, now: number, capacity = 64, horizon = 7): PlannedReminder[] {
  if (!data.settings.notifications || capacity <= 0) return [];
  const today = effectiveDate(new Date(now), data.settings.dayEndsAt);
  const wallToday = dateKey(new Date(now));
  const candidates: PlannedReminder[] = [];
  const progressCache = new Map<string, Progress>();
  const habits = new Map(data.habits.map(h => [h.id, h]));
  for (const reminder of data.reminders ?? []) {
    const habit = habits.get(reminder.habitId);
    if (!reminder.enabled || !habit) continue;
    validateReminder(reminder);
    let emitted = 0;
    // A definition cannot occupy more than the available OS slots. Keep all
    // definitions, but bound transient planning memory even for minute repeats.
    for (let day = 0; day < horizon && emitted < capacity; day++) {
      const wallDate = addDays(wallToday, day), d = parseDate(wallDate);
      if (!reminder.days.includes(d.getDay())) continue;
      const start = reminder.kind === 'fixed' ? reminder.time : reminder.from;
      const end = reminder.kind === 'fixed' ? start : reminder.to;
      const step = reminder.kind === 'fixed' ? 1 : reminder.every;
      for (let minute = start; minute <= end && emitted < capacity; minute += step) {
        const fire = parseDate(wallDate);
        fire.setHours(Math.floor(minute / 60), minute % 60, 0, 0);
        if (fire.getHours() !== Math.floor(minute / 60) || fire.getMinutes() !== minute % 60) continue; // Spring-forward gap.
        const at = fire.getTime();
        if (at <= now) continue;
        const logDate = effectiveDate(fire, data.settings.dayEndsAt);
        if (!isScheduled(habit, logDate)) continue;
        const key = `${habit.id}|${logDate}`;
        let progress = progressCache.get(key);
        if (!progress) {
          progress = getProgress(habit, data.logs, logDate, today, data.settings);
          progressCache.set(key, progress);
        }
        if ((progress.successful && (habit.type === 'build' || logDate <= today)) || progress.skipped || progress.inactive) continue;
        candidates.push({ id: `tally-reminder-${reminder.id}-${at}`, reminderId: reminder.id, habitId: habit.id, at, title: habit.name });
        emitted++;
      }
    }
    candidates.sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
    candidates.splice(capacity);
  }
  return candidates.sort((a, b) => a.at - b.at || a.id.localeCompare(b.id)).slice(0, capacity);
}
