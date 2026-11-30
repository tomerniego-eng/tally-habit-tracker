// Only import local-notification entry points. The package's root barrel also
// imports remote push/topic subscription native modules that Expo Go may not
// contain, and can throw before any screen is rendered.
// Keep this boundary isolated and covered by startup tests when updating Expo.
export { setNotificationHandler } from 'expo-notifications/build/NotificationsHandler';
export { getPermissionsAsync, requestPermissionsAsync } from 'expo-notifications/build/NotificationPermissions';
export { getAllScheduledNotificationsAsync } from 'expo-notifications/build/getAllScheduledNotificationsAsync';
export { cancelScheduledNotificationAsync } from 'expo-notifications/build/cancelScheduledNotificationAsync';
export { scheduleNotificationAsync } from 'expo-notifications/build/scheduleNotificationAsync';
export { setNotificationChannelAsync } from 'expo-notifications/build/setNotificationChannelAsync';
export {
  addNotificationResponseReceivedListener,
  getLastNotificationResponseAsync,
  clearLastNotificationResponseAsync,
} from 'expo-notifications/build/NotificationsEmitter';
export { IosAuthorizationStatus } from 'expo-notifications/build/NotificationPermissions.types';
export { AndroidImportance } from 'expo-notifications/build/NotificationChannelManager.types';
export { SchedulableTriggerInputTypes } from 'expo-notifications/build/Notifications.types';
export type { NotificationPermissionsStatus } from 'expo-notifications/build/NotificationPermissions.types';
export type { NotificationResponse } from 'expo-notifications/build/Notifications.types';
