import { z } from 'zod';
import { parseDate } from './calculations';
import { DEFAULT_SETTINGS } from './types';
import { QUIT_TYPES, emptyQuitData } from './quitTypes';
import { emptyJournalData } from './journalTypes';

const text = z.string().max(500000);
const id = z.string().min(1).max(180);
const finite = z.number().finite();
const timestamp = finite.min(-8640000000000000).max(8640000000000000);
const date = z.string().refine(s => { try { parseDate(s); return true; } catch { return false; } }, 'Invalid calendar date');
const time = z.number().int().min(0).max(1439);
const days = z.array(z.number().int().min(0).max(6)).max(7).refine(a => new Set(a).size === a.length);
const period = z.enum(['daily', 'weekly', 'monthly', 'yearly']);
const format = z.enum(['calendar', 'days', 'hours', 'weeks']);
const milestone = z.object({ id, label: text, amount: finite.positive(), unit: z.enum(['days', 'months', 'years']), targetDate: date.optional() });
const settings = z.object({
  dayEndsAt: time, weekStartsOn: z.number().int().min(0).max(6), completedBehavior: z.enum(['bottom', 'collapse']),
  haptics: z.boolean(), appearance: z.enum(['system', 'light', 'dark']), accentColor: z.string().regex(/^#[0-9a-f]{6}$/i),
  sounds: z.boolean(), notifications: z.boolean(), currency: z.string().regex(/^[A-Z]{3}$/),
  quitDefaultFormat: format, quitCheckInTime: time, quotesEnabled: z.boolean(),
  language: z.literal('en').optional(), numberLocale: z.enum(['system', 'en-AU', 'en-US', 'de-DE', 'fr-FR']).optional(),
  appLockEnabled: z.boolean().optional(), backupReminder: z.boolean().optional(), lastBackupAt: timestamp.nullable().optional(), onboardingCompleted: z.boolean().optional(),
}).strict();
const habit = z.object({
  id, name: text.min(1), icon: text, color: z.string().regex(/^#[0-9a-f]{6}$/i), type: z.enum(['build', 'limit', 'measure']),
  target: finite.nonnegative(), unit: text.min(1), period, days, increment: finite.positive(), timeOfDay: z.enum(['Morning', 'Afternoon', 'Evening', 'Anytime']),
  startDate: date, startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable().optional(), why: text,
  archived: z.boolean(), order: finite, sample: z.boolean(),
  inactivePeriods: z.array(z.object({ start: date, end: date.nullable(), reason: z.enum(['archive', 'vacation']) })
    .refine(p => p.end === null || p.end >= p.start)).optional(),
}).strict().refine(h => h.type === 'measure' || h.target > 0);
const tracker = z.object({
  id, name: text.min(1), icon: text, color: z.string().regex(/^#[0-9a-f]{6}$/i), type: z.enum(QUIT_TYPES),
  quitAt: timestamp, format: format.nullable(), archived: z.boolean(), order: finite, spend: finite.nonnegative(),
  spendPeriod: z.enum(['day', 'week']), minutesPerDay: finite.min(0).max(1440), reasons: text, photos: z.array(text).max(500),
  contacts: z.array(z.object({ name: text, phone: text })), pledgeEnabled: z.boolean(), reviewEnabled: z.boolean(),
  pledgeReminder: time.nullable(), reviewReminder: time.nullable(), customMilestones: z.array(milestone),
  checkInTime: time.nullable().optional(), checkInFrequency: z.enum(['daily', 'interval', 'weekdays']).optional(),
  checkInEvery: z.number().int().min(1).max(3650).optional(), checkInDays: days.optional(), checkInReminder: z.boolean().optional(),
}).strict();
const tip = z.object({ id, text, types: z.array(z.enum(QUIT_TYPES)), triggers: z.array(text), times: z.array(z.enum(['morning', 'afternoon', 'evening', 'night'])) });
const quote = z.object({ id, text, author: text.optional(), source: text.optional(), themes: z.array(text) });
const quit = z.object({
  trackers: z.array(tracker),
  attempts: z.array(z.object({ id, trackerId: id, startAt: timestamp, endAt: timestamp.nullable(), note: text, trigger: text,
    customMilestones: z.array(milestone).optional() }).refine(a => a.endAt === null || a.endAt >= a.startAt)),
  pledges: z.array(z.object({ trackerId: id, date })),
  checkIns: z.array(z.object({ trackerId: id, attemptId: id, date, refrained: z.boolean(), confirmedAt: timestamp, note: text })),
  reviews: z.array(z.object({ id, trackerId: id, date, how: text, craving: finite.min(0).max(10), mood: text, triggers: z.array(text), note: text })),
  urges: z.array(z.object({ id, trackerId: id, at: timestamp, date, intensity: z.number().int().min(1).max(10),
    triggers: z.array(text), resisted: z.boolean(), note: text, followUp: z.enum(['passed', 'not-yet']).nullable(), followUpAt: timestamp })),
  customTips: z.array(tip), tipPreferences: z.record(z.string(), z.object({ pinned: z.boolean().optional(), hidden: z.boolean().optional() })),
  tipRatings: z.array(z.object({ urgeId: id, tipId: id, helped: z.boolean() })),
  customQuotes: z.array(quote), quotePreferences: z.record(z.string(), z.object({ favorite: z.boolean().optional(), hidden: z.boolean().optional() })),
  quoteSeen: z.array(text), sosQuoteSeen: z.array(text), dailyQuote: z.object({ date, id }).nullable(),
  sosQuoteId: id.nullable(), celebrationQuoteId: id.nullable(), celebrated: z.array(text),
  sos: z.object({ trackerId: id, startedAt: timestamp }).nullable(),
});
const journal = z.object({
  entries: z.array(z.object({ id, date, mood: z.union([z.literal('mixed'), z.number().int().min(1).max(5)]), tags: z.array(text),
    note: text, photo: text.nullable(), createdAt: timestamp, updatedAt: timestamp })),
  bookmarks: z.array(text), promptsEnabled: z.boolean(),
});
export const appDataSchema = z.object({
  habits: z.array(habit), logs: z.array(z.object({ id, habitId: id, date, amount: finite, note: text, skipped: z.boolean(), createdAt: timestamp, reading: z.boolean().optional() })),
  settings: settings.transform(v => ({ ...DEFAULT_SETTINGS, ...v })),
  reminders: z.array(z.object({ id, habitId: id, enabled: z.boolean(), days, kind: z.enum(['fixed', 'interval']),
    time, from: time, to: time, every: z.number().int().positive() })).default([]),
  timer: z.object({ id, habitId: id, date, unit: text, mode: z.enum(['stopwatch', 'countdown']), durationMs: finite.nonnegative(),
    accumulatedMs: finite.nonnegative(), resumedAt: timestamp.nullable(), state: z.enum(['running', 'paused', 'review']) }).nullable().default(null),
  quit: z.preprocess(v => v === undefined ? emptyQuitData() : v && typeof v === 'object' && !Array.isArray(v) ? { ...emptyQuitData(), ...v } : v, quit),
  journal: z.preprocess(v => v === undefined ? emptyJournalData() : v && typeof v === 'object' && !Array.isArray(v) ? { ...emptyJournalData(), ...v } : v, journal),
  vacations: z.array(z.object({ id, start: date, end: date, habitIds: z.array(id), createdAt: timestamp }).refine(v => v.end >= v.start)).default([]),
}).strict();
