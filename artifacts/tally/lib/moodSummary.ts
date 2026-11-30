import type { MoodEntry } from './journalTypes';

/** Each date gets one numeric vote; Mixed is descriptive, not a neutral score. */
export function dailyMoodSummaries(entries: MoodEntry[]) {
  const groups = new Map<string, MoodEntry[]>();
  for (const entry of entries) groups.set(entry.date, [...(groups.get(entry.date) ?? []), entry]);
  return [...groups].map(([date, rows]) => {
    const scores = rows.flatMap(e => typeof e.mood === 'number' ? [e.mood] : []);
    return { date, mood: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null,
      mixed: rows.some(e => e.mood === 'mixed'), count: rows.length };
  }).sort((a, b) => a.date.localeCompare(b.date));
}
