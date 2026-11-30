import { Directory, File, Paths } from 'expo-file-system';
export async function saveReasonPhoto(uri: string): Promise<string> {
  const folder = new Directory(Paths.document, 'quit-reasons');
  folder.create({ idempotent: true, intermediates: true });
  const extension = /\.(png|jpe?g|webp|heic)$/i.exec(uri.split('?')[0])?.[1] ?? 'jpg';
  const destination = new File(folder, `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${extension}`);
  new File(uri).copy(destination);
  return destination.uri;
}
