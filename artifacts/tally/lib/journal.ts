import { AppData } from './types';
import { JournalData, MoodEntry, MoodInput, emptyJournalData } from './journalTypes';
import { parseDate } from './calculations';
export { emptyJournalData } from './journalTypes';
export { moodComparisons } from './report';
export { dailyMoodSummaries } from './moodSummary';

export interface JournalItem {
  key: string; kind: 'mood' | 'habit' | 'quit'; date: string; title: string; note: string;
  tags: string[]; mood: number | 'mixed' | null; photo: string | null; sourceId: string | null;
  entryId: string; bookmarked: boolean; createdAt: number;
}
export function journalTimeline(data: AppData): JournalItem[] {
  const journal = data.journal ?? emptyJournalData();
  const bookmark = (key: string) => journal.bookmarks.includes(key);
  const items: JournalItem[] = journal.entries.map(e => ({
    key: `mood:${e.id}`, kind: 'mood', date: e.date, title: 'Mood check-in', note: e.note, tags: e.tags,
    mood: e.mood, photo: e.photo, sourceId: null, entryId: e.id, bookmarked: bookmark(`mood:${e.id}`), createdAt: e.createdAt,
  }));
  for (const l of data.logs) if (l.note.trim()) items.push({
    key: `habit:${l.id}`, kind: 'habit', date: l.date, title: data.habits.find(h => h.id === l.habitId)?.name ?? 'Habit note',
    note: l.note, tags: [], mood: null, photo: null, sourceId: l.habitId, entryId: l.id,
    bookmarked: bookmark(`habit:${l.id}`), createdAt: l.createdAt,
  });
  for (const entry of data.quit?.checkIns ?? []) if (entry.note.trim()) {
    const key = `quit:${entry.trackerId}:${entry.date}:${entry.attemptId}`;
    items.push({ key, kind: 'quit', date: entry.date, title: data.quit?.trackers.find(t => t.id === entry.trackerId)?.name ?? 'Quit note',
      note: entry.note, tags: [], mood: null, photo: null, sourceId: entry.trackerId, entryId: key, bookmarked: bookmark(key), createdAt: entry.confirmedAt });
  }
  return items.sort((a,b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt || a.key.localeCompare(b.key));
}
export function filterJournal(items: JournalItem[], filters: { query?: string; sourceId?: string; tag?: string; bookmarkedOnly?: boolean }): JournalItem[] {
  const query = (filters.query ?? '').trim().toLocaleLowerCase();
  return items.filter(e => (!query || `${e.title} ${e.note} ${e.tags.join(' ')} ${e.date}`.toLocaleLowerCase().includes(query))
    && (!filters.sourceId || e.sourceId === filters.sourceId)
    && (!filters.tag || e.tags.includes(filters.tag)) && (!filters.bookmarkedOnly || e.bookmarked));
}
export type JournalAction =
  | { kind: 'save'; input: MoodInput; id: string }
  | { kind: 'delete'; id: string }
  | { kind: 'bookmark'; key: string }
  | { kind: 'prompts'; enabled: boolean };
export function journalMutation(before: JournalData, action: JournalAction, today: string, now: number): JournalData {
  if (action.kind === 'prompts') return { ...before, promptsEnabled: action.enabled };
  if (action.kind === 'bookmark') {
    if (!action.key) throw new Error('Choose an entry to bookmark.');
    return { ...before, bookmarks: before.bookmarks.includes(action.key) ? before.bookmarks.filter(k => k !== action.key) : [...before.bookmarks, action.key] };
  }
  const existing = before.entries.find(e => e.id === action.id);
  if (action.kind === 'delete') {
    if (!existing) throw new Error('This mood entry no longer exists.');
    return { ...before, entries: before.entries.filter(e => e.id !== action.id), bookmarks: before.bookmarks.filter(k => k !== `mood:${action.id}`) };
  }
  const input = action.input;
  parseDate(input.date);
  if (input.date > today) throw new Error('Choose today or a previous day.');
  if (existing && existing.date !== input.date) throw new Error("To record another day, open that day's own check-in. Your existing entry has not been moved.");
  if (input.mood !== 'mixed' && (!Number.isInteger(input.mood) || input.mood < 1 || input.mood > 5)) throw new Error('Choose a mood or Mixed day.');
  const entry: MoodEntry = { ...input, id: action.id, tags: [...new Set(input.tags.map(t => t.trim()).filter(Boolean))],
    note: input.note.trim(), photo: input.photo || null, createdAt: existing?.createdAt ?? now, updatedAt: now };
  return { ...before, entries: existing ? before.entries.map(e => e.id === action.id ? entry : e) : [...before.entries, entry] };
}
