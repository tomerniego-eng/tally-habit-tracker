import AsyncStorage from '@react-native-async-storage/async-storage';

// Sharing choices live apart from habit data and backups, one blob per account.
export type ShareMode = 'off' | 'summary' | 'habits';
export interface SharePref { mode: ShareMode; ids: string[]; connectionId: string }
export type SharePrefs = Record<string, SharePref>;
const key = (userId: string) => `tally.social.prefs.v1.${userId}`;

export async function loadPrefs(userId: string): Promise<SharePrefs> {
  try {
    const raw = await AsyncStorage.getItem(key(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as SharePrefs;
    const out: SharePrefs = {};
    for (const [id, p] of Object.entries(parsed ?? {})) {
      if (p && ['off', 'summary', 'habits'].includes(p.mode) && Array.isArray(p.ids) && typeof p.connectionId === 'string') out[id] = { mode: p.mode, ids: p.ids.filter(x => typeof x === 'string'), connectionId: p.connectionId };
    }
    return out;
  } catch { return {}; }
}
export async function savePrefs(userId: string, prefs: SharePrefs): Promise<void> {
  await AsyncStorage.setItem(key(userId), JSON.stringify(prefs));
}
