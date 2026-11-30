import { AppData, DEFAULT_SETTINGS } from './types';
import { effectiveDate } from './calculations';
import { upgradeData } from './mutations';
import { emptyQuitData } from './quitTypes';
import { emptyJournalData } from './journalTypes';
// Browser preview only: device builds use expo-sqlite in storage.ts.
// No SharedArrayBuffer/server-header requirement and no network persistence.
const KEY = 'tally-browser-preview-v1';
export async function readData(): Promise<AppData> {
  const raw = localStorage.getItem(KEY);
  if (!raw) return { habits: [], logs: [], settings: { ...DEFAULT_SETTINGS }, reminders: [], timer: null, quit: emptyQuitData(), journal: emptyJournalData() };
  const envelope = JSON.parse(raw) as { schemaVersion: number; data: AppData };
  if (![1, 2, 3, 4, 5].includes(envelope.schemaVersion)) throw new Error('This preview data uses an unsupported version. Your iPhone data is separate and unchanged.');
  const settings = { ...DEFAULT_SETTINGS, ...envelope.data.settings,
    onboardingCompleted: envelope.data.settings.onboardingCompleted ?? true };
  const data = upgradeData({ ...envelope.data, settings, reminders: envelope.data.reminders ?? [], timer: envelope.data.timer ?? null, quit: { ...emptyQuitData(), ...envelope.data.quit }, journal: { ...emptyJournalData(), ...envelope.data.journal } }, effectiveDate(new Date(), settings.dayEndsAt));
  if (envelope.schemaVersion < 5) localStorage.setItem(KEY, JSON.stringify({ schemaVersion: 5, data }));
  return data;
}
export async function persistData(_before: AppData, after: AppData): Promise<void> {
  // A quota or permission failure rejects; never pretend the data was saved.
  localStorage.setItem(KEY, JSON.stringify({ schemaVersion: 5, data: after }));
}
