import { addDays, effectiveDate, parseDate } from './calculations';
import { milestones } from './quit';
import type { AppData } from './types';
import type { QuitNotice } from './quitTypes';
import { checkInUnlockAt, quitCheckInStatus } from './quitCheckIns';
import { trackerCheckInSettings } from './quitSchedule';
export function planQuitNotifications(data:AppData,now:number,capacity=64,horizon=7):QuitNotice[] {
  if (!data.settings.notifications || !data.quit || capacity <= 0) return [];
  const q=data.quit, notices:QuitNotice[]=[];
  const active=q.trackers.filter(t=>!t.archived);
  const today=effectiveDate(new Date(now),0), end=parseDate(addDays(today,horizon));
  end.setHours(0,0,0,0);
  const add=(notice:QuitNotice) => { if (notice.at>now && notice.at<end.getTime()) notices.push(notice); };
  for (const t of active) {
    if (t.checkInReminder) {
      const logicalToday = effectiveDate(new Date(now), data.settings.dayEndsAt);
      for (let i = 0; i <= horizon; i++) {
        const date = addDays(logicalToday, i);
        const at = checkInUnlockAt(date, trackerCheckInSettings(t, data.settings));
        const status = quitCheckInStatus(q, t, date, at, data.settings);
        if (status.scheduled && !status.record?.refrained) add({
          id: `tally-quit-checkin-${t.id}-${t.quitAt}-${date}`, at, date, trackerId: t.id, kind: 'checkin',
          title: `${t.name}: check-in`, body: 'Record whether you refrained on this day.',
        });
      }
    }
    for (const m of milestones(t,now).all.filter(m=>!m.reached)) add({
      id:`tally-quit-milestone-${t.id}-${t.quitAt}-${m.id}`,at:m.at,trackerId:t.id,kind:'milestone',
      title:`${t.name}: ${m.label}`,body:'Take a moment to recognise your progress.',
    });
  }
  for (const u of q.urges) if (u.followUp===null && active.some(t=>t.id===u.trackerId)) add({
    id:`tally-quit-urge-${u.id}`,at:u.followUpAt,trackerId:u.trackerId,urgeId:u.id,kind:'urge',
    title:'Did it pass?',body:'Check in with yourself about the urge you recorded.',
  });
  if (q.sos && active.some(t=>t.id===q.sos!.trackerId)) add({
    id:`tally-quit-sos-${q.sos.trackerId}-${q.sos.startedAt}`,at:q.sos.startedAt+600000,trackerId:q.sos.trackerId,kind:'sos',
    title:'Your ten-minute pause is complete',body:'Notice how you feel now. The next small step is yours.',
  });
  // Keep urgent one-off check-ins ahead of repeat reminders when the OS fills.
  return notices.sort((a,b)=>Number(b.kind==='urge'||b.kind==='sos')-Number(a.kind==='urge'||a.kind==='sos') || a.at-b.at || a.id.localeCompare(b.id)).slice(0,capacity);
}
