import type { CounterFormat, QuitData } from './_quitTypes';
export type Period = 'daily' | 'weekly' | 'monthly' | 'yearly';
export type TimeOfDay = 'Morning' | 'Afternoon' | 'Evening' | 'Anytime';
// Start is inclusive, end is exclusive; null means still inactive.
export interface InactivePeriod {
  start: string;
  end: string | null;
  reason: 'archive' | 'vacation';
}
export interface Habit {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: 'build' | 'limit';
  target: number;
  unit: string;
  period: Period;
  days: number[];
  increment: number;
  timeOfDay: TimeOfDay;
  startDate: string;
  why: string;
  archived: boolean;
  inactivePeriods?: InactivePeriod[];
  order: number;
  sample: boolean;
}
export type HabitInput = Omit<Habit, 'id' | 'archived' | 'inactivePeriods' | 'order' | 'sample'>;
export interface HabitLog {
  id: string;
  habitId: string;
  date: string;
  amount: number;
  note: string;
  skipped: boolean;
  createdAt: number;
}
export interface Settings {
  dayEndsAt: number;
  weekStartsOn: number;
  completedBehavior: 'bottom' | 'collapse';
  haptics: boolean;
  appearance: 'system' | 'light' | 'dark';
  accentColor: string;
  sounds: boolean;
  notifications: boolean;
  currency: string;
  quitDefaultFormat: CounterFormat;
  quotesEnabled: boolean;
}
export interface Reminder {
  id: string;
  habitId: string;
  enabled: boolean;
  days: number[];
  kind: 'fixed' | 'interval';
  time: number; // Minutes after local midnight.
  from: number;
  to: number;
  every: number; // Interval minutes.
}
export type ReminderInput = Omit<Reminder, 'id' | 'habitId'>;
export interface TimerSession {
  id: string;
  habitId: string;
  date: string;
  unit: string;
  mode: 'stopwatch' | 'countdown';
  durationMs: number;
  accumulatedMs: number;
  resumedAt: number | null;
  state: 'running' | 'paused' | 'review';
}
export interface AppData {
  habits: Habit[];
  logs: HabitLog[];
  settings: Settings;
  reminders?: Reminder[];
  timer?: TimerSession | null;
  quit?: QuitData;
}
export const DEFAULT_SETTINGS: Settings = {
  dayEndsAt: 0, weekStartsOn: 1, completedBehavior: 'bottom', haptics: true,
  appearance: 'system', accentColor: '#2E6B65', sounds: true, notifications: false,
  currency: 'AUD', quitDefaultFormat: 'calendar', quotesEnabled: true,
};
export interface Progress {
  start: string;
  end: string;
  total: number;
  ratio: number;
  scheduled: boolean;
  skipped: boolean;
  ended: boolean;
  inactive: boolean;
  successful: boolean;
  status: 'complete' | 'partial' | 'missed' | 'skipped' | 'pending' | 'over' | 'inactive';
}
export interface Stats {
  currentStreak: number;
  bestStreak: number;
  completionRate: number;
  successes: number;
  eligiblePeriods: number;
  allTimeTotal: number;
}
