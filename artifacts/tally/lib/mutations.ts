import { AppData, DEFAULT_SETTINGS, Habit, HabitLog } from './types';
import { parseDate } from './calculations';

export function prepareAmount(habit: Habit, logs: HabitLog[], date: string, amount: number, useAsTapAmount = false): { habit: Habit; amount: number } {
  if (!Number.isFinite(amount)) throw new Error('Enter a valid amount.');
  if (habit.type === 'measure') return { habit, amount };
  if (useAsTapAmount && amount === 0) throw new Error('The tap amount must be greater than zero.');
  const dayTotal = Math.max(0, logs.filter(l => l.habitId === habit.id && l.date === date).reduce((sum, l) => sum + l.amount, 0));
  return { habit: useAsTapAmount && amount > 0 ? { ...habit, increment: amount } : habit,
    amount: Math.max(amount, -dayTotal) };
}

export function setArchiveState(habit: Habit, archived: boolean, date: string): Habit {
  parseDate(date);
  const periods = habit.inactivePeriods ?? [];
  const open = periods.find(p => p.reason === 'archive' && p.end === null);
  if (!!open === archived) return habit;
  if (open && date < open.start) throw new Error('Restore date cannot precede the archive date.');
  return { ...habit, archived, inactivePeriods: archived
    ? [...periods, { start: date, end: null, reason: 'archive' }]
    : periods.map(p => p.reason === 'archive' && p.end === null ? { ...p, end: date } : p) };
}

// Version 1 recorded no archive timestamps. Never fabricate a historical gap:
// retain every old log and start the unknown, still-open archive at upgrade day.
export function upgradeData(data: AppData, date: string): AppData {
  parseDate(date);
  return { ...data, settings: { ...DEFAULT_SETTINGS, ...data.settings },
    habits: data.habits.map(h => h.inactivePeriods ? h : {
      ...h, inactivePeriods: h.archived ? [{ start: date, end: null, reason: 'archive' }] : [],
    }) };
}
