import { z } from 'zod';

const streak = z.number().int().min(0).max(10_000_000);
export const socialSummary = z.object({
  currentDailyStreak: streak, bestDailyStreak: streak, dailyHabitsShared: streak,
}).strict().refine(s => s.bestDailyStreak >= s.currentDailyStreak, 'Best streak cannot be below current streak.');
const habit = z.object({
  id: z.string().min(1).max(150), name: z.string().trim().min(1).max(120),
  icon: z.string().max(40), color: z.string().regex(/^#[0-9a-f]{6}$/i),
  type: z.enum(['build', 'limit']), period: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
  progress: z.number().finite().min(0), target: z.number().finite().positive(), unit: z.string().max(100),
  currentStreak: streak, bestStreak: streak,
}).strict();
export const socialSharing = z.object({
  mode: z.enum(['summary', 'habits']), summary: socialSummary, habits: z.array(habit).max(5000),
}).strict().refine(s => s.mode !== 'summary' || s.habits.length === 0, 'Summary sharing must not include habit names or IDs.')
  .refine(s => new Set(s.habits.map(h => h.id)).size === s.habits.length, 'Duplicate habit.');
const peer = z.string().min(1).max(150);
export const socialAction = z.discriminatedUnion('action', [
  z.object({ action: z.literal('profile'), displayName: z.string().trim().min(1).max(48) }).strict(),
  z.object({ action: z.literal('invite'), code: z.string().trim().regex(/^[a-f0-9]{12}$/i) }).strict(),
  ...(['accept', 'decline', 'remove', 'block', 'unblock'] as const).map(action => z.object({ action: z.literal(action), friendId: peer }).strict()),
  z.object({ action: z.literal('share'), friendId: peer, connectionId: z.string().uuid(), expectedVersion: z.number().int().nonnegative(), sharing: socialSharing.nullable() }).strict(),
  z.object({ action: z.literal('cheer'), friendId: peer, cheer: z.enum(['cheer', 'well-done', 'keep-going']) }).strict(),
  z.object({ action: z.literal('delete-account') }).strict(),
]);
export const socialPair = (a: string, b: string) => [a, b].sort().join(':');
