import React, { createContext, ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { router } from 'expo-router';
import { useHabits } from './HabitContext';
import { notificationSupported, requestNotificationPermission, synchronizeNotifications, subscribeNotificationTaps, NotificationStatus } from '@/lib/notifications';

interface NotificationContextValue {
  status: NotificationStatus;
  supported: boolean;
  enableNotifications: () => Promise<boolean>;
  reschedule: () => Promise<void>;
}
const Context = createContext<NotificationContextValue | null>(null);
export function NotificationProvider({ children }: { children: ReactNode }) {
  const data = useHabits();
  const latest = useRef(data);
  latest.current = data;
  const [status, setStatus] = useState<NotificationStatus>({ permission: 'unknown', scheduled: 0, error: null });
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const generation = useRef(0);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  function reschedule(): Promise<void> {
    const version = ++generation.current;
    const next = queue.current.catch(() => undefined).then(async () => {
      if (!latest.current.ready || version !== generation.current) return;
      try {
        const result = await synchronizeNotifications(latest.current, () => version === generation.current);
        if (mounted.current && version === generation.current) setStatus(result);
      } catch (e) {
        if (mounted.current && version === generation.current) setStatus(s => ({ ...s, error: e instanceof Error ? e.message : 'Could not schedule local notifications.' }));
      }
    });
    queue.current = next;
    return next;
  }
  async function enableNotifications(): Promise<boolean> {
    const allowed = await requestNotificationPermission();
    await data.updateSettings({ notifications: allowed });
    await reschedule();
    if (!allowed) setStatus(s => ({ ...s, permission: notificationSupported ? 'denied' : 'unavailable' }));
    return allowed;
  }
  useEffect(() => {
    if (data.ready) void reschedule();
  }, [data.ready, data.habits, data.logs, data.reminders, data.timer, data.quit, data.settings, data.today]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => { if (state === 'active') void reschedule(); });
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!data.ready) return;
    return subscribeNotificationTaps((habitId, timerId, quit, backup) => {
      if (backup) { router.push('/data-safety'); return; }
      if (quit) {
        if (!latest.current.quit?.trackers.some(t=>t.id===quit.trackerId)) return;
        const id=encodeURIComponent(quit.trackerId);
        if (quit.kind==='checkin') router.push({ pathname:'/(tabs)', params:{ ...(quit.date?{date:quit.date}:{}), navigationId:`quit-${id}-${Date.now()}` } });
        else if (quit.kind==='urge') router.push(`/quit/urge?trackerId=${id}&urgeId=${encodeURIComponent(quit.urgeId ?? '')}`);
        else if (quit.kind==='sos') router.push(`/quit/sos?trackerId=${id}`);
        else router.push(`/quit/${id}?focus=${quit.kind}`);
        return;
      }
      if (!latest.current.habits.some(h => h.id === habitId)) return;
      if (timerId && latest.current.timer?.id === timerId) router.push('/timer');
      else router.push(`/habit/${habitId}`);
    });
  }, [data.ready]);
  return <Context.Provider value={{ status, supported: notificationSupported, enableNotifications, reschedule }}>{children}</Context.Provider>;
}
export function useNotifications(): NotificationContextValue {
  const value = useContext(Context);
  if (!value) throw new Error('useNotifications must be used inside NotificationProvider.');
  return value;
}
