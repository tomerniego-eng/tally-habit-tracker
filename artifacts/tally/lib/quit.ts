import { addDays, dateKey, daysBetween, effectiveDate, parseDate, periodBounds } from './calculations';
import type { Settings } from './types';
import type { CounterFormat, QuitAttempt, QuitData, QuitPledge, QuitTip, QuitTracker, QuitUrge, Milestone, TipRating } from './quitTypes';

export function parseQuitDate(date: string, time: string): number {
  const value = parseDate(date);
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error('Use a 24-hour time such as 08:30.');
  const [h, m] = time.split(':').map(Number);
  value.setHours(h, m, 0, 0);
  if (value.getHours() !== h || value.getMinutes() !== m) throw new Error('That local time does not exist because the clocks change. Choose another time.');
  return value.getTime();
}
export function quitDateFields(ms: number) {
  const d = new Date(ms);
  return { date: dateKey(d), time: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` };
}
// Calendar arithmetic preserves wall-clock quit time and clamps anniversaries
// (Feb 29 -> Feb 28), rather than using fixed 30/365-day multipliers.
export function calendarAt(start: number, amount: number, unit: 'days' | 'months' | 'years'): number {
  const a = new Date(start), d = new Date(start);
  if (unit === 'days') d.setDate(a.getDate() + amount);
  else {
    d.setDate(1);
    d.setMonth(a.getMonth() + amount * (unit === 'years' ? 12 : 1));
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(a.getDate(), last));
  }
  return d.getTime();
}
export function calendarDays(start: number, now: number): number {
  if (now <= start) return 0;
  let days = Math.max(0, daysBetween(dateKey(new Date(start)), dateKey(new Date(now))));
  if (calendarAt(start, days, 'days') > now) days--;
  return Math.max(0, days);
}
export function elapsedCalendarDays(start:number,now:number):number {
  if (now<=start) return 0;
  const whole=calendarDays(start,now), anchor=calendarAt(start,whole,'days'), next=calendarAt(start,whole+1,'days');
  return whole+(now-anchor)/(next-anchor);
}
export function elapsedQuit(startAt: number, now: number) {
  now = Math.max(startAt, now);
  const start = new Date(startAt), end = new Date(now);
  let years = Math.max(0, end.getFullYear() - start.getFullYear());
  if (calendarAt(startAt, years, 'years') > now) years--;
  const yearAnchor = calendarAt(startAt, years, 'years');
  let months = (end.getFullYear() - new Date(yearAnchor).getFullYear()) * 12 + end.getMonth() - new Date(yearAnchor).getMonth();
  while (months > 0 && calendarAt(startAt, years * 12 + months, 'months') > now) months--;
  const anchor = calendarAt(startAt, years * 12 + months, 'months');
  const days = calendarDays(anchor, now);
  // Under a year the calendar format explicitly uses TOTAL days, not months.
  const totalDays = calendarDays(startAt, now);
  const displayAnchor = years ? calendarAt(anchor, days, 'days') : calendarAt(startAt, totalDays, 'days');
  const secs = Math.max(0, Math.floor((now - displayAnchor) / 1000));
  return { years, months, days, hours: Math.floor(secs / 3600), minutes: Math.floor(secs % 3600 / 60), seconds: secs % 60,
    totalDays, totalHours: Math.max(0, Math.floor((now - startAt) / 3600000)) };
}
export function formatCounter(startAt: number, format: CounterFormat, now: number) {
  const e = elapsedQuit(startAt, now), n = (x: number) => x.toLocaleString('en-AU');
  if (format === 'weeks') {
    const seconds = Math.max(0, Math.floor((now - startAt) / 1000));
    const days = Math.floor(seconds / 86400), weeks = Math.floor(days / 7);
    return { main: `${n(weeks)} ${weeks === 1 ? 'week' : 'weeks'}`,
      detail: `${days % 7} ${days % 7 === 1 ? 'day' : 'days'} · ${Math.floor(seconds / 3600) % 24} hr ${Math.floor(seconds / 60) % 60} min ${seconds % 60} sec` };
  }
  if (format === 'hours') return { main: `${n(e.totalHours)} hours`, detail: `${e.minutes} min ${e.seconds} sec` };
  if (format === 'days') return { main: `${n(e.totalDays)} days`, detail: `${e.hours} hr ${e.minutes} min ${e.seconds} sec` };
  return e.years > 0
    ? { main: `${n(e.years)} ${e.years === 1 ? 'year' : 'years'}`, detail: `${e.months} months · ${e.days} days` }
    : { main: `${n(e.totalDays)} ${e.totalDays === 1 ? 'day' : 'days'}`, detail: `${e.hours} hr ${e.minutes} min ${e.seconds} sec` };
}
export function savings(tracker: QuitTracker, now: number) {
  const elapsed = elapsedCalendarDays(tracker.quitAt,now);
  const daily = tracker.spend / (tracker.spendPeriod === 'week' ? 7 : 1);
  const d = new Date(now);
  const daysInMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const daysInYear = daysBetween(`${d.getFullYear()}-01-01`, `${d.getFullYear() + 1}-01-01`);
  const reclaimedHours = elapsed * tracker.minutesPerDay / 60;
  return { saved: elapsed * daily, monthly: daily * daysInMonth, yearly: daily * daysInYear, reclaimedHours, reclaimedDays: reclaimedHours / 24 };
}
export function milestones(tracker: QuitTracker, now: number) {
  const all: Milestone[] = [];
  const put = (id: string, label: string, at: number, major = true) => all.push({ id, label, at, reached: at <= now, major });
  for (const d of [1, 3, 5, 7, 10, 14, 21]) put(`day-${d}`, d < 14 ? `${d} ${d === 1 ? 'day' : 'days'}` : `${d / 7} weeks`, calendarAt(tracker.quitAt, d, 'days'));
  for (const m of [1, 2, 3, 6, 9]) put(`month-${m}`, `${m} ${m === 1 ? 'month' : 'months'}`, calendarAt(tracker.quitAt, m, 'months'));
  const years = elapsedQuit(tracker.quitAt, now).years;
  // Every annual anniversary gets a celebration; 1–10 and multiples of five
  // are major badges. Generation extends with elapsed time, with no fixed cap.
  for (let y = 1; y <= Math.max(10, Math.ceil((years+1)/5)*5); y++) put(`year-${y}`, `${y} ${y === 1 ? 'year' : 'years'}`, calendarAt(tracker.quitAt, y, 'years'), y <= 10 || y % 5 === 0);
  const thousands = Math.floor(calendarDays(tracker.quitAt, now) / 1000);
  for (let k = 1; k <= thousands + 1; k++) put(`thousand-${k}`, `${(k * 1000).toLocaleString('en-AU')} days`, calendarAt(tracker.quitAt, k * 1000, 'days'));
  for (const m of tracker.customMilestones) {
    const at = m.targetDate ? parseQuitDate(m.targetDate, '00:00') : calendarAt(tracker.quitAt, m.amount, m.unit);
    // Fixed calendar events before the current attempt belong to its history.
    if (at >= tracker.quitAt) put(`custom-${m.id}`, m.label, at);
  }
  all.sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
  const reached = all.filter(m => m.reached), next = all.find(m => !m.reached)!;
  const last = reached.at(-1)?.at ?? tracker.quitAt;
  const progress = Math.max(0, Math.min(1, (now - last) / Math.max(1, next.at - last)));
  return { all, reached, next, progress };
}
export function attemptStats(tracker: QuitTracker, attempts: QuitAttempt[], now: number) {
  const list = attempts.filter(a => a.trackerId === tracker.id);
  let longestMs = 0, longestDays = 0, totalCleanDays = 0, bestMilestone: Milestone | null = null, bestDuration = -1;
  for (const a of list) {
    const end = Math.min(now, a.endAt ?? now), ms = Math.max(0, end - a.startAt);
    longestMs = Math.max(longestMs, ms);
    const cleanDays=elapsedCalendarDays(a.startAt,end);
    longestDays=Math.max(longestDays,cleanDays);
    totalCleanDays += cleanDays;
    const best = milestones({ ...tracker, quitAt: a.startAt, customMilestones:a.customMilestones ?? tracker.customMilestones }, end).reached.at(-1);
    if (best && best.at - a.startAt > bestDuration) { bestMilestone = best; bestDuration = best.at - a.startAt; }
  }
  return { longestMs, longestDays, totalCleanDays, attemptCount: list.length, bestMilestone };
}
export function pledgeStreak(trackerId: string, pledges: QuitPledge[], today: string): number {
  const days = new Set(pledges.filter(p => p.trackerId === trackerId && p.date <= today).map(p => p.date));
  let d = days.has(today) ? today : addDays(today, -1), count = 0;
  while (days.has(d)) { count++; d = addDays(d, -1); }
  return count;
}
export function timeBand(at: number): 'morning' | 'afternoon' | 'evening' | 'night' {
  const h = new Date(at).getHours();
  return h >= 5 && h < 12 ? 'morning' : h < 17 && h >= 12 ? 'afternoon' : h >= 17 && h < 22 ? 'evening' : 'night';
}
export function rankTips(tips: QuitTip[], data: QuitData, tracker: QuitTracker, triggers: string[], at: number): QuitTip[] {
  const band = timeBand(at);
  const feedback = new Map<string, number>();
  for (const r of data.tipRatings) feedback.set(r.tipId, (feedback.get(r.tipId) ?? 0) + (r.helped ? 1 : -1));
  const candidates = tips.filter(t => !data.tipPreferences[t.id]?.hidden && (t.types.includes(tracker.type) || t.types.includes('custom')));
  const score = (t: QuitTip) => [
    t.types.includes(tracker.type) ? 1 : 0,
    t.triggers.some(x => triggers.includes(x)) ? 1 : 0,
    t.times.includes(band) ? 1 : 0,
    data.tipPreferences[t.id]?.pinned ? 1 : 0,
    feedback.get(t.id) ?? 0,
  ];
  return candidates.sort((a, b) => {
    const aa = score(a), bb = score(b);
    for (let i = 0; i < aa.length; i++) if (aa[i] !== bb[i]) return bb[i] - aa[i];
    return a.id.localeCompare(b.id);
  });
}
export function urgeInsights(urges: QuitUrge[], trackerId: string | null, settings: Settings, ratings: TipRating[] = []) {
  const list = urges.filter(u => !trackerId || u.trackerId === trackerId);
  const tags = new Map<string, number>(), weeks = new Map<string, number>();
  const heatmap = Array.from({ length: 7 }, () => Array(24).fill(0) as number[]);
  for (const u of list) {
    for (const tag of new Set(u.triggers)) tags.set(tag, (tags.get(tag) ?? 0) + 1);
    const date = effectiveDate(new Date(u.at), settings.dayEndsAt);
    const d = parseDate(date), hour = new Date(u.at).getHours();
    heatmap[d.getDay()][hour]++;
    const week = periodBounds(date, 'weekly', settings.weekStartsOn).start;
    weeks.set(week, (weeks.get(week) ?? 0) + 1);
  }
  const ids = new Set(list.map(u => u.id)), helped = new Map<string, number>();
  for (const r of ratings) if (ids.has(r.urgeId) && r.helped) helped.set(r.tipId, (helped.get(r.tipId) ?? 0) + 1);
  const weekly: { date: string; count: number }[] = [];
  const keys = [...weeks.keys()].sort();
  if (keys.length) for (let d = keys[0]; d <= keys.at(-1)!; d = addDays(d, 7)) weekly.push({ date: d, count: weeks.get(d) ?? 0 });
  return { total: list.length, resistedPercent: list.length ? Math.round(list.filter(u => u.resisted).length / list.length * 100) : 0,
    triggerCounts: [...tags].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
    heatmap, weekly, helpfulTips: [...helped].map(([tipId, count]) => ({ tipId, count })).sort((a, b) => b.count - a.count) };
}
export function celebrationKey(trackerId: string, attempts: QuitAttempt[], milestoneId: string) {
  return `${attempts.find(a => a.trackerId === trackerId && a.endAt === null)?.id ?? trackerId}:${milestoneId}`;
}
export function rideRemaining(startedAt:number,now:number):number {
  return Math.max(0,Math.min(600000,600000-(now-startedAt)));
}
export function breathingPhase(startedAt:number,now:number):'inhale'|'exhale' {
  return Math.max(0,now-startedAt)%10000<4000?'inhale':'exhale';
}
