import { AppData } from './types';
export type { NotificationStatus } from './notificationTypes';
import type { NotificationStatus } from './notificationTypes';

export const notificationSupported = false;
export async function requestNotificationPermission(): Promise<boolean> { return false; }
export async function synchronizeNotifications(_data: AppData, _current = () => true): Promise<NotificationStatus> {
  return { permission: 'unavailable', scheduled: 0, error: null };
}
export function subscribeNotificationTaps(_open: (habitId: string, timerId?: string) => void): () => void {
  return () => {};
}
