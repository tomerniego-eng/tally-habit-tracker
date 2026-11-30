import { addDays, dateKey, effectiveDate, parseDate } from './calculations';
import type { QuitData, QuitTracker } from './quitTypes';
import type { Settings } from './types';
import { quitCheckInDue, trackerCheckInSettings } from './quitSchedule';

/** One wall-clock cutoff inside the Tally day, including overnight day boundaries. */
export function checkInUnlockAt(date: string, settings: Pick<Settings, 'dayEndsAt' | 'quitCheckInTime'>): number {
  parseDate(date);
  const minute = settings.quitCheckInTime ?? 1200;
  if (![minute, settings.dayEndsAt].every(n => Number.isInteger(n) && n >= 0 && n <= 1439)) {
    throw new Error('Choose a valid daily confirmation time.');
  }
  const wallDate = addDays(date, minute < settings.dayEndsAt ? 1 : 0);
  // A skipped spring-forward time unlocks at the first valid minute afterwards.
  // The first occurrence of a repeated autumn time unlocks it for the rest of the day.
  for (let m = minute; m < 1440; m++) {
    const candidate = parseDate(wallDate);
    candidate.setHours(Math.floor(m / 60), m % 60, 0, 0);
    if (dateKey(candidate) === wallDate && candidate.getHours() === Math.floor(m / 60) && candidate.getMinutes() === m % 60) return candidate.getTime();
  }
  return parseDate(addDays(wallDate, 1)).getTime();
}

export function quitCheckInStatus(data: Pick<QuitData, 'checkIns' | 'attempts'>, tracker: QuitTracker, date: string, now: number, settings: Settings) {
  if (!Number.isFinite(now) || !Number.isFinite(new Date(now).getTime())) throw new Error('Choose a valid current time.');
  const today = effectiveDate(new Date(now), settings.dayEndsAt);
  const isToday = date === today;
  const attempts = data.attempts.filter(a => a.trackerId === tracker.id);
  const current = attempts.find(a => a.endAt === null);
  const startOf = (a: typeof attempts[number]) => a.endAt === null ? tracker.quitAt : a.startAt;
  const coversDate = (a: typeof attempts[number]) => date >= effectiveDate(new Date(startOf(a)), settings.dayEndsAt)
    && (a.endAt === null || date <= effectiveDate(new Date(a.endAt), settings.dayEndsAt));
  const candidates = (data.checkIns ?? []).filter(c => c.trackerId === tracker.id && c.date === date && (!isToday || c.attemptId === current?.id));
  const record = [...candidates].sort((a, b) => b.confirmedAt - a.confirmedAt)[0];
  // Keep existing history attached to its original attempt. For an unrecorded
  // past day, use the latest attempt that actually covered that Tally day.
  const attempt = isToday ? current : record ? attempts.find(a => a.id === record.attemptId)
    : attempts.filter(coversDate).sort((a, b) => startOf(b) - startOf(a))[0];
  const attemptId = attempt?.id ?? record?.attemptId ?? '';
  const timing = trackerCheckInSettings(tracker, settings);
  const unlockAt = checkInUnlockAt(date, timing);
  const minute = timing.quitCheckInTime ?? 1200;
  const unlockLabel = `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
  const scheduled = Boolean(attempt && coversDate(attempt) && quitCheckInDue(tracker, date, settings, startOf(attempt)));
  // Retain days actually confirmed (including undo) after changing a schedule.
  // A note-only record must not make an off-day eligible.
  const retainedDay = Boolean(record && (record.refrained || record.confirmedAt > 0));
  const applicable = !tracker.archived && date <= today && (retainedDay || scheduled);
  const locked = isToday && now < unlockAt;
  const canConfirm = applicable && !locked && Boolean(attempt && coversDate(attempt) && now >= startOf(attempt)) && !record?.refrained;
  const canUndo = applicable && Boolean(record?.refrained);
  const reason = !applicable ? attempt && coversDate(attempt) && !scheduled ? 'No check-in scheduled for this day.' : 'Choose a day from when this tracker started through today.'
    : !attemptId ? 'The attempt for this date could not be found.' : locked ? `Available from ${unlockLabel}.` : '';
  return { record, canConfirm, canUndo, isToday, applicable, scheduled, unlockAt, unlockLabel, locked, reason, attemptId };
}
