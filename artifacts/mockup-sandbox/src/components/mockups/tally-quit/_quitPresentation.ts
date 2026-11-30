import type { QuitType } from './_quitTypes';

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
/** Compact reclaimed-time text from hours (derived from savings().reclaimedHours). */
export function formatReclaimedTime(hours: number): string {
  if (!Number.isFinite(hours) || hours < 0) return 'Unavailable';
  if (hours === 0) return '0 min';
  // Preserve whole earned minutes without rounding partial hours/days upward.
  const mins = Math.floor(hours * 60 + 1e-8);
  if (mins < 1) return '<1 min';
  if (mins < 60) return `${mins} min`;
  const wholeHours = Math.floor(mins / 60), remainingMinutes = mins % 60;
  const hourText = (n: number) => `${n.toLocaleString('en-AU')} ${n === 1 ? 'hr' : 'hrs'}`;
  if (wholeHours < 48) return `${hourText(wholeHours)}${remainingMinutes ? ` ${remainingMinutes} min` : ''}`;
  const days = Math.floor(wholeHours / 24), remainingHours = wholeHours % 24;
  return `${days.toLocaleString('en-AU')} days${remainingHours ? ` ${hourText(remainingHours)}` : remainingMinutes ? ` ${remainingMinutes} min` : ''}`;
}
