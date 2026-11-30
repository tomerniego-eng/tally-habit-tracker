import { addDays, effectiveDate, parseDate } from './calculations';
import type { QuitTracker } from './quitTypes';
import type { Settings } from './types';

export function validateQuitCheckInSettings(tracker: Pick<QuitTracker, 'checkInTime' | 'checkInFrequency' | 'checkInEvery' | 'checkInDays' | 'checkInReminder'>) {
  if (tracker.checkInTime != null && (!Number.isInteger(tracker.checkInTime) || tracker.checkInTime < 0 || tracker.checkInTime > 1439)) throw new Error('Choose a valid check-in time.');
  if (tracker.checkInFrequency !== undefined && !['daily', 'interval', 'weekdays'].includes(tracker.checkInFrequency)) throw new Error('Choose a check-in frequency.');
  if (tracker.checkInEvery !== undefined && (!Number.isInteger(tracker.checkInEvery) || tracker.checkInEvery < 1 || tracker.checkInEvery > 3650)) throw new Error('Check in every 1 to 3,650 whole days.');
  if (tracker.checkInFrequency === 'interval' && tracker.checkInEvery === undefined) throw new Error('Enter how many days between check-ins.');
  if (tracker.checkInDays !== undefined && (!Array.isArray(tracker.checkInDays) || tracker.checkInDays.some(d => !Number.isInteger(d) || d < 0 || d > 6) || new Set(tracker.checkInDays).size !== tracker.checkInDays.length)) throw new Error('Choose valid check-in weekdays.');
  if (tracker.checkInFrequency === 'weekdays' && !tracker.checkInDays?.length) throw new Error('Choose at least one check-in weekday.');
  if (tracker.checkInReminder !== undefined && typeof tracker.checkInReminder !== 'boolean') throw new Error('Choose whether to remind you about check-ins.');
}

function ordinal(date: string) {
  const local = parseDate(date);
  const utc = new Date(0);
  utc.setUTCFullYear(local.getFullYear(), local.getMonth(), local.getDate());
  utc.setUTCHours(0, 0, 0, 0);
  return utc.getTime() / 86400000;
}

/** Intervals use calendar dates, not 24-hour chunks; each attempt starts its own cadence. */
export function quitCheckInDue(tracker: QuitTracker, date: string, settings: Settings, startAt = tracker.quitAt): boolean {
  validateQuitCheckInSettings(tracker);
  const start = effectiveDate(new Date(startAt), settings.dayEndsAt);
  const distance = ordinal(date) - ordinal(start);
  if (distance < 0) return false;
  if (tracker.checkInFrequency === 'weekdays') return tracker.checkInDays!.includes(parseDate(date).getDay());
  if (tracker.checkInFrequency === 'interval') return distance % tracker.checkInEvery! === 0;
  return true;
}

export function trackerCheckInSettings(tracker: QuitTracker, settings: Settings) {
  return { dayEndsAt: settings.dayEndsAt, quitCheckInTime: tracker.checkInTime ?? settings.quitCheckInTime };
}

export function nextQuitCheckInDate(tracker: QuitTracker, from: string, settings: Settings): string {
  validateQuitCheckInSettings(tracker);
  const start = effectiveDate(new Date(tracker.quitAt), settings.dayEndsAt);
  const date = from < start ? start : from;
  parseDate(date);
  if (tracker.checkInFrequency === 'interval') {
    const remaining = (tracker.checkInEvery! - (ordinal(date) - ordinal(start)) % tracker.checkInEvery!) % tracker.checkInEvery!;
    return addDays(date, remaining);
  }
  if (tracker.checkInFrequency === 'weekdays') {
    for (let i = 0; i < 7; i++) {
      const candidate = addDays(date, i);
      if (quitCheckInDue(tracker, candidate, settings)) return candidate;
    }
  }
  return date;
}

export function quitCheckInScheduleLabel(tracker: QuitTracker): string {
  if (tracker.checkInFrequency === 'interval') return tracker.checkInEvery === 1 ? 'Daily' : `Every ${tracker.checkInEvery} days`;
  if (tracker.checkInFrequency === 'weekdays') return (tracker.checkInDays ?? []).map(d => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d]).join(', ');
  return 'Daily';
}
