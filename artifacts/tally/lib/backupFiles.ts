import { Directory, File, Paths } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { BackupEnvelope, BackupPhoto, MAX_BACKUP_BYTES, exportLogsCsv, makeBackup, mapPhotos, parseBackup } from './backup';
import type { AppData } from './types';

const extensions: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/heic': 'heic', 'image/heif': 'heif' };
async function readPhoto(uri: string): Promise<BackupPhoto> {
  if (uri.startsWith('data:')) {
    const match = /^data:(image\/[a-z]+);base64,(.+)$/s.exec(uri);
    if (!match) throw new Error('A photo cannot be read. Your tracking data is unchanged.');
    return { mime: match[1], base64: match[2] };
  }
  const file = new File(uri);
  if (!file.exists || file.size > 12 * 1024 * 1024) throw new Error('A photo is missing or exceeds 12 MB. Nothing has been exported.');
  const ext = uri.split('.').pop()?.toLowerCase();
  return { mime: Object.keys(extensions).find(m => extensions[m] === ext) ?? 'image/jpeg', base64: await file.base64() };
}
export async function exportBackup(data: AppData, format: 'json' | 'csv'): Promise<void> {
  if (!await Sharing.isAvailableAsync()) throw new Error('The share sheet is unavailable on this device.');
  const body = format === 'json' ? JSON.stringify(await makeBackup(data, readPhoto)) : exportLogsCsv(data);
  if (body.length > MAX_BACKUP_BYTES) throw new Error('This export exceeds 50 MB.');
  const folder = new Directory(Paths.cache, 'tally-exports');
  folder.create({ idempotent: true, intermediates: true });
  const file = new File(folder, `tally-${format === 'json' ? 'backup' : 'logs'}-${Date.now()}.${format}`);
  file.create(); file.write(body);
  await Sharing.shareAsync(file.uri, { mimeType: format === 'json' ? 'application/json' : 'text/csv', UTI: format === 'json' ? 'public.json' : 'public.comma-separated-values-text', dialogTitle: 'Save your Tally export' });
}
export async function pickBackup(): Promise<BackupEnvelope | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
  if (result.canceled) return null;
  const file = new File(result.assets[0].uri);
  if (file.size > MAX_BACKUP_BYTES) throw new Error('Choose a backup smaller than 50 MB.');
  return parseBackup(await file.text());
}
export async function prepareBackupPhotos(backup: BackupEnvelope, needed?: Set<string>): Promise<{ data: AppData; discard: () => void }> {
  const folder = new Directory(Paths.document, 'restored-photos');
  folder.create({ idempotent: true, intermediates: true });
  const files: File[] = [], uris = new Map<string, string>();
  const discard = () => { for (const file of files) { try { if (file.exists) file.delete(); } catch { /* No data has been published. */ } } };
  try {
    for (const [key, photo] of Object.entries(backup.photos)) {
      if (needed && !needed.has(`backup-photo:${key}`)) continue;
      const file = new File(folder, `${Date.now()}-${Math.random().toString(36).slice(2)}.${extensions[photo.mime]}`);
      files.push(file); file.create(); file.write(photo.base64, { encoding: 'base64' });
      uris.set(`backup-photo:${key}`, file.uri);
    }
    return { data: mapPhotos(backup.data, uri => {
      const mapped = uris.get(uri);
      if (!mapped && !needed) throw new Error('An embedded photo could not be restored.');
      if (!mapped) return uri;
      return mapped;
    }), discard };
  } catch (error) { discard(); throw error; }
}
