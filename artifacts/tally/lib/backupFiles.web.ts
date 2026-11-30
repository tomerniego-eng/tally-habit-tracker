import { BackupEnvelope, BackupPhoto, MAX_BACKUP_BYTES, exportLogsCsv, makeBackup, mapPhotos, parseBackup } from './backup';
import type { AppData } from './types';
async function readPhoto(uri: string): Promise<BackupPhoto> {
  if (uri.startsWith('data:')) {
    const match = /^data:(image\/[a-z]+);base64,(.+)$/s.exec(uri);
    if (!match) throw new Error('A photo cannot be read.');
    return { mime: match[1], base64: match[2] };
  }
  const response = await fetch(uri);
  if (!response.ok) throw new Error('A photo is missing. Nothing has been exported.');
  const blob = await response.blob();
  if (blob.size > 12 * 1024 * 1024) throw new Error('A photo exceeds 12 MB.');
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('A photo could not be read.'));
    reader.readAsDataURL(blob);
  });
  return readPhoto(data);
}
export async function exportBackup(data: AppData, format: 'json' | 'csv'): Promise<void> {
  const body = format === 'json' ? JSON.stringify(await makeBackup(data, readPhoto)) : exportLogsCsv(data);
  if (body.length > MAX_BACKUP_BYTES) throw new Error('This export exceeds 50 MB.');
  const url = URL.createObjectURL(new Blob([body], { type: format === 'json' ? 'application/json' : 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url; link.download = `tally-${format === 'json' ? 'backup' : 'logs'}-${Date.now()}.${format}`;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
export async function pickBackup(): Promise<BackupEnvelope | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = '.json,application/json'; input.style.display = 'none';
    document.body.appendChild(input);
    const cleanup = () => input.remove();
    input.addEventListener('cancel', () => { cleanup(); resolve(null); }, { once: true });
    input.addEventListener('change', () => {
      const file = input.files?.[0]; cleanup();
      if (!file) { resolve(null); return; }
      if (file.size > MAX_BACKUP_BYTES) { reject(new Error('Choose a backup smaller than 50 MB.')); return; }
      file.text().then(text => resolve(parseBackup(text))).catch(reject);
    }, { once: true });
    input.click();
  });
}
export async function prepareBackupPhotos(backup: BackupEnvelope, needed?: Set<string>): Promise<{ data: AppData; discard: () => void }> {
  return { data: mapPhotos(backup.data, uri => {
    if (needed && !needed.has(uri)) return uri;
    const photo = backup.photos[uri.slice(13)];
    if (!photo) throw new Error('An embedded photo could not be restored.');
    return `data:${photo.mime};base64,${photo.base64}`;
  }), discard: () => undefined };
}
