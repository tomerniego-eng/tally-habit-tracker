import { Platform } from 'react-native';
import * as Notifications from './localNotificationSDK';
import { AppData } from './types';
import { timerDeadline } from './phase2';
import { planAllReminders } from './noticePlan';
import type { QuitNotificationTarget } from './notificationTypes';
export type { NotificationStatus } from './notificationTypes';
import type { NotificationStatus } from './notificationTypes';

const OWNER = 'tally-local-v1';
export const notificationSupported = true;
let sound = true, enabled = false;
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: enabled, shouldShowList: enabled, shouldPlaySound: enabled && sound, shouldSetBadge: false,
  }),
});
const allowed = (p: Notifications.NotificationPermissionsStatus) =>
  p.granted || p.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
export async function requestNotificationPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (allowed(current)) return true;
  return allowed(await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: false, allowSound: true },
  }));
}
export async function synchronizeNotifications(data: AppData, current = () => true): Promise<NotificationStatus> {
  enabled = data.settings.notifications;
  sound = data.settings.sounds;
  const existing = await Notifications.getAllScheduledNotificationsAsync();
  const owned = existing.filter(n => n.content.data?.owner === OWNER);
  const permission = await Notifications.getPermissionsAsync();
  const granted = allowed(permission);
  if (!current()) return { permission: granted ? 'granted' : 'denied', scheduled: 0, error: null };
  await Promise.all(owned.map(n => Notifications.cancelScheduledNotificationAsync(n.identifier)));
  if (!enabled || !granted) return { permission: granted ? 'granted' : 'denied', scheduled: 0, error: null };
  const now = Date.now();
  const free = Math.max(0, 64 - (existing.length - owned.length));
  const deadline = data.timer ? timerDeadline(data.timer) : null;
  const timer = data.timer && deadline !== null && deadline > now ? data.timer : null;
  const reminders = planAllReminders(data, now, Math.max(0, free - (timer ? 1 : 0)));
  const channelId = sound ? 'tally-sound' : 'tally-silent';
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync(channelId, {
    name: sound ? 'Tally' : 'Tally (silent)', importance: Notifications.AndroidImportance.DEFAULT, sound: sound ? 'default' : null,
  });
  let scheduled = 0;
  if (timer && free > 0 && current()) {
    await Notifications.scheduleNotificationAsync({
      identifier: `tally-timer-${timer.id}`,
      content: { title: 'Timer finished', body: `${data.habits.find(h => h.id === timer.habitId)?.name ?? 'Your habit'} — review and save your time.`,
        sound: sound ? 'default' : false, data: { owner: OWNER, habitId: timer.habitId, timerId: timer.id } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(deadline!), channelId },
    });
    scheduled++;
  }
  for (const reminder of reminders) {
    // Yield obsolete refreshes promptly so pausing a timer, finishing a habit
    // or disabling notifications need not wait behind 64 stale scheduling calls.
    if (!current()) break;
    await Notifications.scheduleNotificationAsync({
      identifier: reminder.id,
      content: { title: reminder.title, body: 'body' in reminder ? reminder.body : 'A small step for your habit.', sound: sound ? 'default' : false,
        data: 'trackerId' in reminder ? { owner: OWNER, trackerId: reminder.trackerId, quitKind: reminder.kind, ...(reminder.date ? {date:reminder.date} : {}), ...(reminder.urgeId ? {urgeId:reminder.urgeId} : {}) }
          : 'kind' in reminder && reminder.kind === 'backup' ? { owner: OWNER, backup: true }
          : { owner: OWNER, habitId: reminder.habitId, reminderId: reminder.reminderId } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(reminder.at), channelId },
    });
    scheduled++;
  }
  return { permission: 'granted', scheduled, error: free === 0 && (timer || data.settings.backupReminder || data.reminders?.some(r => r.enabled) || data.quit?.trackers.some(t=>!t.archived))
    ? 'All 64 notification slots are currently in use. Your reminders are saved; Tally will retry when you reopen it.' : null };
}
export function subscribeNotificationTaps(open: (habitId: string, timerId?: string, quit?: QuitNotificationTarget, backup?: boolean) => void): () => void {
  let active = true;
  const handle = (response: Notifications.NotificationResponse | null) => {
    const data = response?.notification.request.content.data;
    if (!active || data?.owner !== OWNER) return;
    if (data.backup === true) open('', undefined, undefined, true);
    else if (typeof data.trackerId === 'string' && ['pledge','review','urge','milestone','sos','checkin'].includes(String(data.quitKind))) {
      open('', undefined, { trackerId: data.trackerId, kind: data.quitKind as QuitNotificationTarget['kind'], ...(typeof data.date==='string'?{date:data.date}:{}), urgeId: typeof data.urgeId === 'string' ? data.urgeId : undefined });
    } else if (typeof data.habitId === 'string') open(data.habitId, typeof data.timerId === 'string' ? data.timerId : undefined);
    else return;
    void Notifications.clearLastNotificationResponseAsync().catch(error => console.warn('Could not clear notification response:', error));
  };
  const listener = Notifications.addNotificationResponseReceivedListener(handle);
  void Notifications.getLastNotificationResponseAsync().then(handle).catch(error => console.warn('Could not read notification response:', error));
  return () => { active = false; listener.remove(); };
}
