export interface QuitNotificationTarget {
  trackerId: string;
  kind: 'pledge' | 'review' | 'urge' | 'milestone' | 'sos' | 'checkin';
  date?: string;
  urgeId?: string;
}
export interface NotificationStatus {
  permission: 'unknown' | 'granted' | 'denied' | 'unavailable';
  scheduled: number;
  error: string | null;
}
