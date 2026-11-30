import type { CounterFormat, QuitTracker, QuitType } from './quitTypes';
import { calendarDays } from './quit';
import { QUIT_PRESETS } from './quitContent';
import { formatNumber } from './formatting';

/** Keep personal titles; legacy icon-only names get a readable preset title. */
export function quitTrackerTitle(tracker: Pick<QuitTracker, 'name' | 'type'>): string {
  const name = tracker.name?.trim() ?? '';
  if (/[\p{L}\p{N}]/u.test(name)) return name;
  return tracker.type === 'custom' ? 'Quit tracker' : QUIT_PRESETS.find(p => p.type === tracker.type)?.name ?? 'Quit tracker';
}

/** A top-edge grip must follow the pointer, not the dragged card's centre. */
export function quitDragDestination(pointerY: number, rows: { top: number; height: number }[], from: number): number {
  if (!Number.isFinite(pointerY) || !Number.isInteger(from) || from < 0 || from >= rows.length ||
    rows.some(r => !Number.isFinite(r.top) || !Number.isFinite(r.height) || r.height <= 0)) {
    throw new RangeError('Dragging needs valid measured card positions.');
  }
  return rows.reduce((to, r, i) => to + Number(i !== from && r.top + r.height / 2 < pointerY), 0);
}

/** The running HH:MM:SS clock measures physical seconds; calendar-day totals retain local anniversaries. */
export function elapsedClock(startAt: number, now: number) {
  if (!Number.isFinite(startAt) || !Number.isFinite(now)) throw new RangeError('Elapsed time needs finite dates.');
  const seconds = Math.max(0, Math.floor((now - startAt) / 1000));
  const pad = (n: number) => String(n).padStart(2, '0');
  return { clock: `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`,
    calendarDays: calendarDays(startAt, now) };
}

/** Legacy calendar preferences open on the full elapsed-hours clock without changing stored history. */
export function normalizeQuitCounterFormat(format?: CounterFormat | null): 'hours' | 'days' | 'weeks' {
  return format === 'days' || format === 'weeks' ? format : 'hours';
}

export function nextQuitCounterFormat(format: CounterFormat): 'hours' | 'days' | 'weeks' {
  const current = normalizeQuitCounterFormat(format);
  return current === 'hours' ? 'days' : current === 'days' ? 'weeks' : 'hours';
}

/** Duration units use real seconds, not local midnight boundaries or approximate months/years. */
export function quitDurationDisplay(startAt: number, format: CounterFormat, now: number) {
  const clock = elapsedClock(startAt, now);
  const seconds = Math.max(0, Math.floor((now - startAt) / 1000));
  const totalHours = Math.floor(seconds / 3600);
  const totalDays = Math.floor(seconds / 86400);
  const hours = totalHours % 24, minutes = Math.floor(seconds / 60) % 60, secs = seconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  const grouped = (n: number) => formatNumber(n);
  const time = `${pad(hours)}:${pad(minutes)}:${pad(secs)}`;
  const mode = normalizeQuitCounterFormat(format);
  const unit = (n: number, name: string) => `${n} ${name}${n === 1 ? '' : 's'}`;
  const tail = `${unit(hours, 'hour')}, ${unit(minutes, 'minute')}, ${unit(secs, 'second')}`;
  if (mode === 'weeks') {
    const weeks = Math.floor(totalDays / 7), days = totalDays % 7;
    return { main: `${grouped(weeks)}w ${days}d ${time}`, label: 'Weeks · days · hours · minutes · seconds',
      calendarDays: clock.calendarDays, spoken: `${unit(weeks, 'week')}, ${unit(days, 'day')}, ${tail}` };
  }
  if (mode === 'days') {
    return { main: `${grouped(totalDays)}d ${time}`, label: 'Days · hours · minutes · seconds',
      calendarDays: clock.calendarDays, spoken: `${unit(totalDays, 'day')}, ${tail}` };
  }
  return { main: `${grouped(totalHours).padStart(2, '0')}:${pad(minutes)}:${pad(secs)}`,
    label: 'Total hours · minutes · seconds', calendarDays: clock.calendarDays,
    spoken: `${unit(totalHours, 'hour')}, ${unit(minutes, 'minute')}, ${unit(secs, 'second')}` };
}

const LABELS: Record<QuitType, string> = {
  alcohol: 'Alcohol-free', smoking: 'Smoke-free', vaping: 'Vape-free', 'nicotine-pouches': 'Pouch-free',
  cannabis: 'Cannabis-free', caffeine: 'Caffeine-free', sugar: 'Sugar-free', 'junk-food': 'Junk-food-free',
  'energy-drinks': 'Energy-drink-free', 'social-media': 'Off social media', doomscrolling: 'No doomscrolling',
  gaming: 'Game-free', porn: 'Porn-free', gambling: 'Gambling-free', 'online-shopping': 'No online shopping',
  'nail-biting': 'No nail biting', 'skin-picking': 'No skin picking', custom: 'Since quitting',
};
/** Quit-type-specific elapsed-time label. Unknown types fall back to a neutral label. */
export function quitTrackingLabel(type: QuitType | string): string {
  return (LABELS as Record<string, string>)[type] ?? 'Since quitting';
}

/** Phrase above the elapsed counter; never guess the grammar of a personal label. */
export function quitCardHeading(tracker: Pick<QuitTracker, 'name' | 'type'>): string {
  const name = (tracker.name ?? '').trim().replace(/\s+/g, ' ');
  const meaningful = /[\p{L}\p{N}]/u.test(name);
  const preset = QUIT_PRESETS.find(p => p.type === tracker.type && p.type !== 'custom');
  if (preset && (!meaningful || name.toLocaleLowerCase('en-AU') === preset.name.toLocaleLowerCase('en-AU'))) {
    const label = tracker.type === 'nicotine-pouches' ? 'Nicotine-pouch-free'
      : tracker.type === 'gaming' ? 'No gaming' : quitTrackingLabel(tracker.type);
    return `${label} for`;
  }
  if (!meaningful || (tracker.type === 'custom' && /^custom$/i.test(name))) return 'Time since quitting';
  // Names which are already tracking phrases must not become "No No …" or "for for".
  if (/^(?:no|off)\s+\S/i.test(name) || /^\S+-free(?:\s+for)*$/i.test(name)) {
    const phrase = name.replace(/[.!]+$/, '').replace(/(?:\s+for)+$/i, '');
    return `${phrase.charAt(0).toUpperCase()}${phrase.slice(1)} for`;
  }
  // Put personal labels first so a narrow card never hides a short name behind a long prefix.
  // Quoting still handles verbs, full sentences, numbers and other languages without guessing grammar.
  return `“${name}” · time since quitting`;
}
/** Compact reclaimed-time text from hours (derived from savings().reclaimedHours). */
export function formatReclaimedTime(hours: number): string {
  if (!Number.isFinite(hours) || hours < 0) return 'Unavailable';
  if (hours === 0) return '0 min';
  // Preserve whole earned minutes without rounding partial hours/days upward.
  const mins = Math.floor(hours * 60 + 1e-8);
  if (mins < 1) return '<1 min';
  if (mins < 60) return `${mins} min`;
  const wholeHours = Math.floor(mins / 60), remainingMinutes = mins % 60;
  const hourText = (n: number) => `${formatNumber(n)} ${n === 1 ? 'hr' : 'hrs'}`;
  if (wholeHours < 48) return `${hourText(wholeHours)}${remainingMinutes ? ` ${remainingMinutes} min` : ''}`;
  const days = Math.floor(wholeHours / 24), remainingHours = wholeHours % 24;
  return `${formatNumber(days)} days${remainingHours ? ` ${hourText(remainingHours)}` : remainingMinutes ? ` ${remainingMinutes} min` : ''}`;
}
