import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useHabits } from '@/contexts/HabitContext';
import { buildSocialSharing } from '@/lib/social';
import { SharePref, SharePrefs, loadPrefs, savePrefs } from '@/lib/socialPrefs';
import { FriendsData, StaleError } from './useFriendsData';
import { sharable } from './SharingEditor';

/** Per-account, per-friend, per-connection sharing choices plus conservative auto-sync. */
export function useSharingSync(data: FriendsData) {
  const { habits, logs, settings, today, ready } = useHabits();
  const { userId, state, share, refresh, conflicts, revoke } = data;
  const [prefs, setPrefs] = useState<SharePrefs | null>(null);
  const [tick, setTick] = useState(0);
  const [pushed, setPushed] = useState<Record<string, string>>({});
  const [syncError, setSyncError] = useState<string | null>(null);
  const prefsRef = useRef<SharePrefs | null>(null);
  const lastSent = useRef<Record<string, string>>({});
  const refreshRef = useRef(refresh); refreshRef.current = refresh;

  useEffect(() => {
    let live = true; setPrefs(null); prefsRef.current = null; lastSent.current = {};
    if (userId) loadPrefs(userId).then(p => { if (live) { prefsRef.current = p; setPrefs(p); } }).catch(() => { if (live) { prefsRef.current = {}; setPrefs({}); } });
    return () => { live = false; prefsRef.current = null; };
  }, [userId]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', s => { if (s === 'active') { setTick(t => t + 1); refreshRef.current().catch(e => { if (!(e instanceof StaleError)) setSyncError(e instanceof Error ? e.message : 'Could not refresh friends.'); }); } });
    return () => sub.remove();
  }, []);

  const writePrefs = useCallback(async (next: SharePrefs) => {
    const previous = prefsRef.current;
    for (const id of new Set([...Object.keys(previous ?? {}), ...Object.keys(next)])) {
      if (JSON.stringify(previous?.[id]) !== JSON.stringify(next[id])) data.revoke(id);
    }
    // Update the guard synchronously, before storage or React can yield to an
    // already-due old auto-sync timer. Publish only after the durable write.
    prefsRef.current = next;
    try {
      if (userId) await savePrefs(userId, next);
      if (prefsRef.current === next) setPrefs(next);
    } catch (error) {
      if (prefsRef.current === next) prefsRef.current = previous;
      throw error;
    }
  }, [userId, data.revoke]);

  /** Choices only count for the connection they were made on. */
  const prefFor = useCallback((friendId: string, connectionId: string): SharePref | undefined => {
    const p = prefs?.[friendId];
    return p && p.connectionId === connectionId && p.mode !== 'off' ? p : undefined;
  }, [prefs]);

  const build = useCallback((p: SharePref) => {
    const eligible = sharable(habits);
    const ids = p.ids.filter(id => eligible.some(h => h.id === id));
    return ids.length ? buildSocialSharing(p.mode === 'habits' ? 'habits' : 'summary', ids, eligible, logs, settings, today) : null;
  }, [habits, logs, settings, today]);

  const push = useCallback(async (friendId: string, connectionId: string, p: SharePref) => {
    const current = prefsRef.current?.[friendId];
    if (!current || current.connectionId !== connectionId || JSON.stringify(current) !== JSON.stringify(p)) return;
    const sharing = build(p);
    if (!sharing) throw new Error('None of the chosen habits are active any more. Choose habits again.');
    const r = await share(friendId, connectionId, sharing);
    if (r) { lastSent.current[friendId] = JSON.stringify(sharing); setPushed(m => ({ ...m, [friendId]: new Date().toISOString() })); }
  }, [build, share]);

  const stop = useCallback(async (friendId: string, connectionId: string) => {
    data.revoke(friendId);
    delete lastSent.current[friendId];
    if (prefs) { const n = { ...prefs }; delete n[friendId]; await writePrefs(n); }
    await share(friendId, connectionId, null);
  }, [data, prefs, share, writePrefs]);

  const forget = useCallback(async (friendId: string) => {
    data.revoke(friendId);
    delete lastSent.current[friendId];
    if (prefs && prefs[friendId]) { const n = { ...prefs }; delete n[friendId]; await writePrefs(n); }
  }, [data, prefs, writePrefs]);

  useEffect(() => {
    if (!state || !prefs) return;
    const timer = setTimeout(() => {
      for (const f of state.friends) {
        const p = f.status === 'accepted' ? prefFor(f.id, f.connectionId) : undefined;
        if (!p || conflicts.includes(f.id)) continue;
        const sharing = build(p);
        if (!sharing) {
          // Every chosen habit is gone: stop sharing and forget the choice so nothing re-enables.
          if (!ready) continue;
          revoke(f.id); delete lastSent.current[f.id];
          const n = { ...(prefsRef.current ?? {}) }; delete n[f.id];
          void writePrefs(n).catch(e => setSyncError(e instanceof Error ? e.message : 'Could not save sharing choices.'));
          if (f.mySharing) share(f.id, f.connectionId, null).then(() => setSyncError(null)).catch(e => setSyncError(e instanceof Error ? e.message : 'Could not stop sharing.'));
          return;
        }
        const json = JSON.stringify(sharing);
        if (lastSent.current[f.id] === json) continue;
        if (f.mySharing && JSON.stringify(f.mySharing) === json) { lastSent.current[f.id] = json; continue; }
        lastSent.current[f.id] = json;
        push(f.id, f.connectionId, p).then(() => setSyncError(null)).catch(e => { delete lastSent.current[f.id]; setSyncError(e instanceof Error ? e.message : 'Could not update a friend.'); });
      }
    }, 1500);
    return () => clearTimeout(timer);
  }, [state, prefs, build, prefFor, conflicts, push, tick, ready, revoke, share, writePrefs]);

  return { prefs, prefFor, writePrefs, push, stop, forget, pushed, syncError, build };
}
