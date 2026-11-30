import { planReminders, PlannedReminder } from './phase2';
import { planQuitNotifications } from './quitNotifications';
import type { AppData } from './types';
import type { QuitNotice } from './quitTypes';
import { BackupNotice, planBackupReminder } from './backupReminder';
export function planAllReminders(data:AppData,now:number,capacity=64): (PlannedReminder|QuitNotice|BackupNotice)[] {
  if (capacity <= 0) return [];
  const quit=planQuitNotifications(data,now,capacity);
  const urgent=quit.filter(n=>n.kind==='urge'||n.kind==='sos');
  const backup=planBackupReminder(data.settings,now).slice(0,Math.max(0,capacity-urgent.length));
  const remaining=Math.max(0,capacity-urgent.length-backup.length);
  const regular=[...planReminders(data,now,remaining),...quit.filter(n=>n.kind!=='urge' && n.kind!=='sos')]
    .sort((a,b)=>a.at-b.at || a.id.localeCompare(b.id)).slice(0,remaining);
  return [...urgent,...backup,...regular];
}
