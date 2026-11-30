export type MoodValue = 1 | 2 | 3 | 4 | 5 | 'mixed';
export interface MoodEntry {
  id: string;
  date: string;
  mood: MoodValue;
  tags: string[];
  note: string;
  photo: string | null;
  createdAt: number;
  updatedAt: number;
}
export type MoodInput = Pick<MoodEntry, 'date' | 'mood' | 'tags' | 'note' | 'photo'>;
export interface JournalData {
  entries: MoodEntry[];
  bookmarks: string[];
  promptsEnabled: boolean;
}
export const emptyJournalData = (): JournalData => ({ entries: [], bookmarks: [], promptsEnabled: false });
