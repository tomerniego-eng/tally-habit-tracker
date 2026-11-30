import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { checkInUnlockAt } from '@/lib/quitCheckIns';
import type { Settings } from '@/lib/types';
import type { QuitTracker } from '@/lib/quitTypes';

/** Refresh at the quit-confirmation cutoff without rerendering every second. */
export function useConsistencyNow(today: string, settings: Settings, trackers: QuitTracker[] = []): number {
  const [now, setNow] = useState(Date.now);
  const clockKey = JSON.stringify([settings.quitCheckInTime ?? 1200, ...trackers.filter(t => !t.archived).map(t => [t.id, t.quitAt, t.checkInTime ?? settings.quitCheckInTime ?? 1200])]);
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    refresh();
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    return () => {
      listener.remove();
    };
  }, [today, settings.dayEndsAt, clockKey]);
  useEffect(() => {
    const values = JSON.parse(clockKey) as [number, ...[string, number, number][]];
    const minutes = [values[0], ...values.slice(1).map(row => (row as [string, number, number])[2])];
    const current = Date.now();
    const next = minutes.map(quitCheckInTime => checkInUnlockAt(today, { dayEndsAt: settings.dayEndsAt, quitCheckInTime })).filter(at => at > current).sort((a, b) => a - b)[0];
    if (next === undefined) return;
    const timer = setTimeout(() => setNow(Date.now()), next - current + 10);
    return () => clearTimeout(timer);
  }, [today, settings.dayEndsAt, clockKey, now]);
  return now;
}
