import { z } from 'zod';
import type { AppData } from './types';
import { emptyQuitData } from './quitTypes';
import { emptyJournalData } from './journalTypes';
import { pauseTimer } from './phase2';
import { appDataSchema } from './backupSchema';

export const MAX_BACKUP_BYTES = 50 * 1024 * 1024;
export interface BackupPhoto { mime: string; base64: string }
export interface BackupEnvelope {
  format: 'tally-backup'; version: 1; exportedAt: number; data: AppData; photos: Record<string, BackupPhoto>;
}
const photoSchema = z.object({
  mime: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif']),
  base64: z.string().max(16 * 1024 * 1024).regex(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/).min(4),
});
const schema = z.object({
  format: z.literal('tally-backup'), version: z.literal(1), exportedAt: z.number().finite(),
  data: appDataSchema, photos: z.record(z.string().regex(/^photo-\d+$/), photoSchema),
}).strict();
function unique(rows: { id: string }[], label: string) {
  if (new Set(rows.map(r => r.id)).size !== rows.length) throw new Error(`The backup contains duplicate ${label}.`);
}
export function validateReferences(data: AppData): void {
  unique(data.habits, 'habits'); unique(data.logs, 'logs'); unique(data.reminders ?? [], 'reminders'); unique(data.vacations ?? [], 'pauses');
  const habitIds = new Set(data.habits.map(h => h.id));
  if ([...data.logs, ...(data.reminders ?? []), ...(data.timer ? [data.timer] : [])].some(r => !habitIds.has(r.habitId)))
    throw new Error('The backup contains entries for a missing habit.');
  if ((data.vacations ?? []).some(v => v.habitIds.some(id => !habitIds.has(id)))) throw new Error('The backup contains a pause for a missing habit.');
  const q = data.quit ?? emptyQuitData(), j = data.journal ?? emptyJournalData();
  unique(q.trackers, 'quit trackers'); unique(q.attempts, 'quit attempts'); unique(q.urges, 'urges'); unique(q.reviews, 'reviews');
  unique(q.customTips, 'tips'); unique(q.customQuotes, 'quotes'); unique(j.entries, 'mood entries');
  const trackerIds = new Set(q.trackers.map(t => t.id)), attemptById = new Map(q.attempts.map(a => [a.id, a]));
  if ([...q.attempts, ...q.urges, ...q.reviews, ...q.pledges, ...q.checkIns, ...(q.sos ? [q.sos] : [])].some(r => !trackerIds.has(r.trackerId)))
    throw new Error('The backup contains history for a missing quit tracker.');
  for (const t of q.trackers) {
    unique(t.customMilestones, 'custom milestones');
    const active = q.attempts.filter(a => a.trackerId === t.id && a.endAt === null);
    if (active.length !== 1 || active[0].startAt !== t.quitAt) throw new Error('The backup has inconsistent quit-attempt history.');
  }
  const checkKeys = q.checkIns.map(c => `${c.trackerId}|${c.date}`);
  if (new Set(checkKeys).size !== checkKeys.length) throw new Error('The backup contains duplicate quit check-ins.');
  if (q.checkIns.some(c => attemptById.get(c.attemptId)?.trackerId !== c.trackerId))
    throw new Error('The backup contains a check-in for a missing quit attempt.');
}
export function parseBackup(text: string): BackupEnvelope {
  if (text.length > MAX_BACKUP_BYTES) throw new Error('This backup exceeds the 50 MB limit.');
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new Error('This is not a readable JSON backup. Your current data is unchanged.'); }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new Error(`This is not a supported Tally backup (${issue.path.join('.') || 'file'}). Your current data is unchanged.`);
  }
  const backup = parsed.data as BackupEnvelope;
  validateReferences(backup.data);
  const uris = photoUris(backup.data);
  for (const uri of uris) {
    if (!uri.startsWith('backup-photo:') || !backup.photos[uri.slice(13)]) throw new Error('The backup is missing an embedded photo.');
  }
  if (Object.keys(backup.photos).some(key => !uris.includes(`backup-photo:${key}`))) throw new Error('The backup contains unreferenced photos.');
  return backup;
}
export function photoUris(data: AppData): string[] {
  return [...new Set([...(data.quit?.trackers.flatMap(t => t.photos) ?? []), ...(data.journal?.entries.flatMap(e => e.photo ? [e.photo] : []) ?? [])])];
}
export function mapPhotos(data: AppData, map: (uri: string) => string): AppData {
  return { ...data, quit: data.quit ? { ...data.quit, trackers: data.quit.trackers.map(t => ({ ...t, photos: t.photos.map(map) })) } : undefined,
    journal: data.journal ? { ...data.journal, entries: data.journal.entries.map(e => ({ ...e, photo: e.photo ? map(e.photo) : null })) } : undefined };
}
export function backupSummary(data: AppData) {
  return { habits: data.habits.length, logs: data.logs.length, quitTrackers: data.quit?.trackers.length ?? 0,
    moodEntries: data.journal?.entries.length ?? 0, photos: photoUris(data).length };
}
export async function makeBackup(data: AppData, readPhoto: (uri: string) => Promise<BackupPhoto>, now = Date.now()): Promise<BackupEnvelope> {
  const photos: Record<string, BackupPhoto> = {}, refs = new Map<string, string>();
  for (const uri of photoUris(data)) {
    const key = `photo-${refs.size + 1}`;
    photos[key] = await readPhoto(uri); refs.set(uri, `backup-photo:${key}`);
  }
  const snapshot = mapPhotos(data, uri => refs.get(uri)!);
  // A backup never keeps accumulating timer time on a shelf or another phone.
  snapshot.timer = data.timer ? pauseTimer(data.timer, now, data.timer.state === 'review') : null;
  const backup: BackupEnvelope = { format: 'tally-backup', version: 1, exportedAt: now, data: snapshot, photos };
  return parseBackup(JSON.stringify(backup));
}
export function restoreData(current: AppData, imported: AppData, mode: 'merge' | 'replace'): AppData {
  const safeTimer = imported.timer ? { ...imported.timer, resumedAt: null, state: imported.timer.state === 'review' ? 'review' as const : 'paused' as const } : null;
  if (mode === 'replace') return { ...imported, timer: safeTimer, settings: { ...imported.settings,
    appLockEnabled: current.settings.appLockEnabled ?? false, onboardingCompleted: true } };
  if (mode !== 'merge') throw new Error('Choose merge or replace.');
  const habitIds = new Set(current.habits.map(h => h.id));
  const newHabits = imported.habits.filter(h => !habitIds.has(h.id));
  const addedIds = new Set(newHabits.map(h => h.id));
  const logIds = new Set(current.logs.map(l => l.id));
  if (imported.logs.some(l => addedIds.has(l.habitId) && logIds.has(l.id)))
    throw new Error('New habit history shares IDs with existing logs. Export your current data before using Replace instead.');
  const q = current.quit ?? emptyQuitData(), incoming = imported.quit ?? emptyQuitData();
  const trackerIds = new Set(q.trackers.map(t => t.id));
  const newTrackers = incoming.trackers.filter(t => !trackerIds.has(t.id)), newTrackerIds = new Set(newTrackers.map(t => t.id));
  for (const key of ['attempts', 'urges', 'reviews'] as const) {
    const existing = new Set(q[key].map(row => row.id));
    if (incoming[key].some(row => newTrackerIds.has(row.trackerId) && existing.has(row.id)))
      throw new Error('New quit history shares IDs with existing entries. Export your current data before using Replace instead.');
  }
  const vacationIds = new Set((current.vacations ?? []).map(v => v.id));
  if (imported.vacations?.some(v => vacationIds.has(v.id) && v.habitIds.some(id => addedIds.has(id))))
    throw new Error('New paused habits share a pause ID with existing history. Export your current data before using Replace instead.');
  const j = current.journal ?? emptyJournalData(), ij = imported.journal ?? emptyJournalData();
  const append = <T extends { id: string }>(a: T[], b: T[]) => {
    const ids = new Set(a.map(r => r.id)); return [...a, ...b.filter(r => !ids.has(r.id))];
  };
  const retained = (entry: { trackerId: string }) => newTrackerIds.has(entry.trackerId);
  const urges = incoming.urges.filter(retained), urgeIds = new Set(urges.map(u => u.id));
  const offset = Math.max(-1, ...current.habits.map(h => h.order)) + 1;
  const qOffset = Math.max(-1, ...q.trackers.map(t => t.order)) + 1;
  return { ...current, habits: [...current.habits, ...newHabits.map((h, i) => ({ ...h, order: offset + i }))],
    logs: append(current.logs, imported.logs.filter(l => addedIds.has(l.habitId))),
    reminders: append(current.reminders ?? [], (imported.reminders ?? []).filter(r => addedIds.has(r.habitId))),
    timer: current.timer ?? (safeTimer && addedIds.has(safeTimer.habitId) ? safeTimer : null),
    vacations: append(current.vacations ?? [], (imported.vacations ?? []).map(v => ({ ...v, habitIds: v.habitIds.filter(id => addedIds.has(id)) })).filter(v => v.habitIds.length)),
    quit: { ...q, trackers: [...q.trackers, ...newTrackers.map((t, i) => ({ ...t, order: qOffset + i }))],
      attempts: append(q.attempts, incoming.attempts.filter(retained)), urges: append(q.urges, urges), reviews: append(q.reviews, incoming.reviews.filter(retained)),
      checkIns: [...q.checkIns, ...incoming.checkIns.filter(retained)], pledges: [...q.pledges, ...incoming.pledges.filter(retained)],
      tipRatings: [...q.tipRatings, ...incoming.tipRatings.filter(r => urgeIds.has(r.urgeId))],
      customTips: append(q.customTips, incoming.customTips), customQuotes: append(q.customQuotes, incoming.customQuotes),
      tipPreferences: { ...incoming.tipPreferences, ...q.tipPreferences }, quotePreferences: { ...incoming.quotePreferences, ...q.quotePreferences },
      celebrated: [...new Set([...q.celebrated, ...incoming.celebrated])], quoteSeen: [...new Set([...q.quoteSeen, ...incoming.quoteSeen])], sosQuoteSeen: [...new Set([...q.sosQuoteSeen, ...incoming.sosQuoteSeen])] },
    journal: { ...j, entries: append(j.entries, ij.entries), bookmarks: [...new Set([...j.bookmarks, ...ij.bookmarks])] } };
}
const csv = (value: unknown) => {
  const raw = String(value ?? '');
  const safe = typeof value === 'number' ? raw : raw.replace(/^\s*[=+@\-\t\r]/, "'$&");
  return `"${safe.replace(/"/g, '""')}"`;
};
export function exportLogsCsv(data: AppData): string {
  const rows: unknown[][] = [['kind', 'id', 'tracker_id', 'name', 'date', 'amount', 'unit', 'status', 'note', 'timestamp']];
  for (const l of data.logs) {
    const h = data.habits.find(h => h.id === l.habitId);
    rows.push(['habit', l.id, l.habitId, h?.name, l.date, l.amount, h?.unit, l.skipped ? 'skipped' : l.reading ? 'reading' : 'logged', l.note, l.createdAt]);
  }
  const q = data.quit ?? emptyQuitData(), name = (id: string) => q.trackers.find(t => t.id === id)?.name;
  for (const c of q.checkIns) rows.push(['quit_checkin', c.attemptId, c.trackerId, name(c.trackerId), c.date, '', '', c.refrained ? 'refrained' : c.note ? 'note_only' : 'unconfirmed', c.note, c.confirmedAt]);
  for (const u of q.urges) rows.push(['urge', u.id, u.trackerId, name(u.trackerId), u.date, u.intensity, 'intensity / 10', u.resisted ? 'resisted' : 'not_resisted', u.note, u.at]);
  for (const a of q.attempts) rows.push(['quit_attempt', a.id, a.trackerId, name(a.trackerId), '', '', '', a.endAt === null ? 'current' : 'ended', a.note, a.startAt]);
  for (const r of q.reviews) rows.push(['quit_review', r.id, r.trackerId, name(r.trackerId), r.date, r.craving, 'craving / 10', r.how, r.note, '']);
  for (const p of q.pledges) rows.push(['quit_pledge', '', p.trackerId, name(p.trackerId), p.date, '', '', 'pledged', '', '']);
  for (const e of data.journal?.entries ?? []) rows.push(['mood', e.id, '', e.tags.join('; '), e.date, e.mood, e.mood === 'mixed' ? '' : 'mood / 5', 'recorded', e.note, e.createdAt]);
  return '\uFEFF' + rows.map(row => row.map(csv).join(',')).join('\r\n') + '\r\n';
}
