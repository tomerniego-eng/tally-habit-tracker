import type { Settings } from './types';
export interface BackupNotice { id: string; at: number; title: string; body: string; kind: 'backup' }
export function planBackupReminder(settings: Settings, now: number): BackupNotice[] {
  if (!settings.notifications || !settings.backupReminder) return [];
  if (!Number.isFinite(now)) throw new Error('A reminder needs a valid current time.');
  const current = new Date(now);
  const at = new Date(current.getFullYear(), current.getMonth(), 1, 10, 0, 0, 0);
  const monthStart = new Date(current.getFullYear(), current.getMonth(), 1).getTime();
  if (at.getTime() <= now || (settings.lastBackupAt != null && settings.lastBackupAt >= monthStart)) at.setMonth(at.getMonth() + 1);
  return [{ id: `tally-backup-${at.getFullYear()}-${at.getMonth() + 1}`, at: at.getTime(), kind: 'backup',
    title: 'Time for a Tally backup', body: 'Export a JSON backup and save it somewhere safe. Backups are not automatic.' }];
}
