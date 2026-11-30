import { dateKey, effectiveDate, parseDate } from './calculations';
import { calendarAt, celebrationKey, milestones } from './quit';
import { QUIT_QUOTES, QUIT_TIPS } from './quitContent';
import { QUIT_TYPES, QuitData, QuitQuote, QuitTip, QuitTrackerInput, QuitUrgeInput, QuitReviewInput, CounterFormat, TipPreference, QuotePreference } from './quitTypes';
import type { Settings } from './types';
import { quitCheckInStatus } from './quitCheckIns';
import { validateQuitCheckInSettings } from './quitSchedule';

export type QuitAction =
  | { kind:'tracker'; input:QuitTrackerInput; id:string }
  | { kind:'archive'; trackerId:string; archived:boolean }
  | { kind:'delete'; trackerId:string }
  | { kind:'order'; ids:string[] }
  | { kind:'order-visible'; ids:string[] }
  | { kind:'move'; trackerId:string; direction:-1|1 }
  | { kind:'format'; trackerId:string; format:CounterFormat }
  | { kind:'reset'; trackerId:string; at:number; note:string; trigger:string; id:string }
  | { kind:'pledge'; trackerId:string; date:string }
  | { kind:'review'; input:QuitReviewInput; id:string }
  | { kind:'checkin'; trackerId:string; date:string; refrained:boolean }
  | { kind:'checkin-note'; trackerId:string; date:string; attemptId:string; note:string }
  | { kind:'urge'; input:QuitUrgeInput; id:string }
  | { kind:'answer'; urgeId:string; passed:boolean }
  | { kind:'rating'; urgeId:string; tipId:string; helped:boolean }
  | { kind:'tip'; input:Omit<QuitTip,'id'>; id:string }
  | { kind:'tipPreference'; tipId:string; preference:TipPreference }
  | { kind:'quote'; input:Omit<QuitQuote,'id'>; id:string }
  | { kind:'quotePreference'; quoteId:string; preference:QuotePreference }
  | { kind:'rotateQuote'; surface:'daily'|'sos'|'milestone' }
  | { kind:'celebrate'; trackerId:string; milestoneId:string }
  | { kind:'sos'; trackerId:string|null; restart?:boolean };
const requireText = (value:string,label:string) => { if (!value.trim()) throw new Error(`Enter ${label}.`); };
function validTime(at:number,now:number) {
  if (!Number.isFinite(at) || !Number.isFinite(new Date(at).getTime()) || at > now) throw new Error('Choose a valid date and time, no later than now.');
}
export function validateQuitTracker(input:QuitTrackerInput,now:number) {
  validateQuitCheckInSettings(input);
  requireText(input.name,'a tracker name');
  if (!QUIT_TYPES.includes(input.type)) throw new Error('Choose a quit type.');
  if (!/^#[0-9a-f]{6}$/i.test(input.color)) throw new Error('Choose a six-digit hex colour.');
  validTime(input.quitAt,now);
  if (!Number.isFinite(input.spend) || input.spend < 0 || !['day','week'].includes(input.spendPeriod)) throw new Error('Enter a non-negative amount spent per day or week.');
  if (!Number.isFinite(input.minutesPerDay) || input.minutesPerDay < 0 || input.minutesPerDay > 1440) throw new Error('Enter time used per day between 0 and 1,440 minutes.');
  if (input.format !== null && !['calendar','days','hours','weeks'].includes(input.format)) throw new Error('Choose a counter format.');
  for (const minute of [input.pledgeReminder,input.reviewReminder]) if (minute !== null && (!Number.isInteger(minute) || minute < 0 || minute > 1439)) throw new Error('Use a valid reminder time.');
  if (input.contacts.length > 3 || input.contacts.some(c => !c.name.trim() || !/^\+?[\d ()-]{3,}$/.test(c.phone.trim()))) throw new Error('Add up to three contacts with a name and valid phone number.');
  const seen = new Set<string>();
  for (const m of input.customMilestones) {
    requireText(m.label,'a milestone name');
    if (!m.id || seen.has(m.id) || !Number.isInteger(m.amount) || m.amount <= 0 || !['days','months','years'].includes(m.unit)) throw new Error('Use unique milestones with positive whole days, months or years.');
    seen.add(m.id);
    if (m.targetDate !== undefined) parseDate(m.targetDate);
    if (!Number.isFinite(calendarAt(input.quitAt,m.amount,m.unit))) throw new Error('That milestone date is outside the calendar range.');
  }
}
export function rotateQuote(data:QuitData,surface:'daily'|'sos'|'milestone',date:string):QuitData {
  const pool=[...QUIT_QUOTES,...data.customQuotes].filter(q=>!data.quotePreferences[q.id]?.hidden && (surface !== 'sos' || q.themes.includes('craving')));
  if (surface === 'daily' && data.dailyQuote?.date === date && pool.some(q=>q.id===data.dailyQuote!.id)) return data;
  if (!pool.length) return { ...data,...(surface === 'daily' ? {dailyQuote:null} : surface === 'sos' ? {sosQuoteId:null} : {celebrationQuoteId:null}) };
  let seen=surface==='sos'?(data.sosQuoteSeen??[]):data.quoteSeen;
  let fresh=pool.filter(q=>!seen.includes(q.id));
  if (!fresh.length) { const ids=new Set(pool.map(q=>q.id)); seen=seen.filter(id=>!ids.has(id)); fresh=pool; }
  fresh.sort((a,b)=> (surface==='sos'?Number(data.quoteSeen.includes(a.id))-Number(data.quoteSeen.includes(b.id)):0)
    || Number(!!data.quotePreferences[b.id]?.favorite)-Number(!!data.quotePreferences[a.id]?.favorite));
  const chosen=fresh[0].id;
  return { ...data,quoteSeen:surface==='sos'?[...new Set([...data.quoteSeen,chosen])]:[...seen,chosen],
    ...(surface==='sos'?{sosQuoteSeen:[...seen,chosen]}:{}),
    ...(surface === 'daily' ? {dailyQuote:{date,id:chosen}} : surface === 'sos' ? {sosQuoteId:chosen} : {celebrationQuoteId:chosen}) };
}
export function quitMutation(before:QuitData,action:QuitAction,now:number,settings:Settings):QuitData {
  const tracker = (id:string) => {
    const t=before.trackers.find(t=>t.id===id); if (!t) throw new Error('This quit tracker could not be found.'); return t;
  };
  const active = (id:string) => { const t=tracker(id); if (t.archived) throw new Error('Restore this tracker before recording an entry.'); return t; };
  const today=effectiveDate(new Date(now),settings.dayEndsAt);
  const validDay = (id:string,date:string) => {
    const t=active(id); parseDate(date);
    if (date > today || date < effectiveDate(new Date(t.quitAt),settings.dayEndsAt)) throw new Error('Choose a day within this attempt, no later than today.');
  };
  switch(action.kind) {
    case 'tracker': {
      validateQuitTracker(action.input,now);
      const old=before.trackers.find(t=>t.id===action.id);
      if (old) {
        const ended=before.attempts.filter(a=>a.trackerId===old.id && a.endAt!==null);
        if (ended.some(a=>a.endAt! > action.input.quitAt)) throw new Error('The current attempt cannot start before a previous attempt ended.');
      }
      const t={...action.input,name:action.input.name.trim(),id:action.id,order:old?.order ?? before.trackers.length,archived:old?.archived ?? false};
      const savedMilestones=t.customMilestones.map(m=>({...m}));
      const attempts=old ? before.attempts.map(a=>a.trackerId===t.id && a.endAt===null ? {...a,startAt:t.quitAt,customMilestones:savedMilestones} : a)
        : [...before.attempts,{id:`${t.id}-initial`,trackerId:t.id,startAt:t.quitAt,endAt:null,note:'',trigger:'',customMilestones:savedMilestones}];
      return {...before,trackers:old ? before.trackers.map(x=>x.id===t.id?t:x) : [...before.trackers,t],attempts};
    }
    case 'archive': {
      tracker(action.trackerId);
      return {...before,trackers:before.trackers.map(t=>t.id===action.trackerId?{...t,archived:action.archived}:t),
        sos:action.archived && before.sos?.trackerId===action.trackerId?null:before.sos};
    }
    case 'order': {
      if (new Set(action.ids).size !== action.ids.length || action.ids.some(id=>!before.trackers.some(t=>t.id===id))) throw new Error('The tracker order is invalid.');
      const all=[...action.ids,...[...before.trackers].sort((a,b)=>a.order-b.order).map(t=>t.id).filter(id=>!action.ids.includes(id))];
      return {...before,trackers:before.trackers.map(t=>({...t,order:all.indexOf(t.id)}))};
    }
    case 'order-visible': {
      if (new Set(action.ids).size !== action.ids.length) throw new Error('The tracker order is invalid.');
      action.ids.forEach(id => active(id));
      const selected = new Set(action.ids);
      const ordered = [...before.trackers].sort((a, b) => a.order - b.order);
      let next = 0;
      const all = ordered.map(t => selected.has(t.id) ? action.ids[next++] : t.id);
      return { ...before, trackers: before.trackers.map(t => ({ ...t, order: all.indexOf(t.id) })) };
    }
    case 'move': {
      const t = active(action.trackerId);
      if (action.direction !== -1 && action.direction !== 1) throw new Error('Choose move up or move down.');
      const ordered = [...before.trackers].sort((a, b) => a.order - b.order);
      const ids = ordered.filter(x => !x.archived).map(x => x.id);
      const from = ids.indexOf(t.id), to = from + action.direction;
      if (to < 0 || to >= ids.length) return before;
      [ids[from], ids[to]] = [ids[to], ids[from]];
      const all = [...ids, ...ordered.filter(x => x.archived).map(x => x.id)];
      return { ...before, trackers: before.trackers.map(x => ({ ...x, order: all.indexOf(x.id) })) };
    }
    case 'format':
      tracker(action.trackerId);
      if (!['calendar','days','hours','weeks'].includes(action.format)) throw new Error('Choose a counter format.');
      return {...before,trackers:before.trackers.map(t=>t.id===action.trackerId?{...t,format:action.format}:t)};
    case 'delete': {
      const t = tracker(action.trackerId);
      const attemptIds = new Set(before.attempts.filter(a => a.trackerId === t.id).map(a => a.id));
      const urgeIds = new Set(before.urges.filter(u => u.trackerId === t.id).map(u => u.id));
      const celebrationPrefixes = [...attemptIds, t.id].map(id => `${id}:`);
      const ownedSOS = before.sos?.trackerId === t.id;
      return { ...before,
        trackers: before.trackers.filter(x => x.id !== t.id).sort((a, b) => a.order - b.order).map((x, order) => ({ ...x, order })),
        attempts: before.attempts.filter(a => a.trackerId !== t.id),
        checkIns: (before.checkIns ?? []).filter(c => c.trackerId !== t.id),
        pledges: before.pledges.filter(p => p.trackerId !== t.id),
        reviews: before.reviews.filter(r => r.trackerId !== t.id),
        urges: before.urges.filter(u => u.trackerId !== t.id),
        tipRatings: before.tipRatings.filter(r => !urgeIds.has(r.urgeId)),
        celebrated: before.celebrated.filter(key => !celebrationPrefixes.some(prefix => key.startsWith(prefix))),
        sos: ownedSOS ? null : before.sos,
        sosQuoteId: ownedSOS ? null : before.sosQuoteId,
      };
    }
    case 'reset': {
      const t=active(action.trackerId); validTime(action.at,now);
      const current=before.attempts.find(a=>a.trackerId===t.id && a.endAt===null);
      if (!current || action.at < current.startAt) throw new Error('The reset must be after the current attempt began.');
      return {...before,trackers:before.trackers.map(x=>x.id===t.id?{...x,quitAt:action.at}:x),
        attempts:[...before.attempts.map(a=>a.id===current.id?{...a,endAt:action.at,note:action.note.trim(),trigger:action.trigger.trim(),customMilestones:t.customMilestones.map(m=>({...m}))}:a),
          {id:action.id,trackerId:t.id,startAt:action.at,endAt:null,note:'',trigger:'',customMilestones:t.customMilestones.map(m=>({...m}))}],sos:before.sos?.trackerId===t.id?null:before.sos};
    }
    case 'checkin': {
      const t = active(action.trackerId);
      const status = quitCheckInStatus(before, t, action.date, now, settings);
      if (!status.applicable) throw new Error(status.reason || 'Choose a day from when this tracker started through today.');
      if (typeof action.refrained !== 'boolean') throw new Error('Choose whether to confirm this day.');
      if (action.refrained && status.record?.refrained) return before;
      if (action.refrained && !status.canConfirm) throw new Error(status.reason || 'This day cannot be confirmed yet.');
      if (!action.refrained && !status.canUndo) throw new Error('There is no confirmation to undo.');
      const record = { trackerId: t.id, attemptId: status.attemptId, date: action.date, refrained: action.refrained,
        confirmedAt: action.refrained ? now : status.record!.confirmedAt, note: status.record?.note ?? '' };
      return { ...before, checkIns: [...(before.checkIns ?? []).filter(c => !(c.trackerId === t.id && c.attemptId === status.attemptId && c.date === action.date)), record] };
    }
    case 'checkin-note': {
      tracker(action.trackerId); parseDate(action.date);
      if (typeof action.note !== 'string' || action.note.length > 10000) throw new Error('Keep the review note under 10,000 characters.');
      const records = before.checkIns ?? [];
      if (!records.some(c => c.trackerId === action.trackerId && c.attemptId === action.attemptId && c.date === action.date)) throw new Error('Confirm a day before adding its review note.');
      return { ...before, checkIns: records.map(c => c.trackerId === action.trackerId && c.attemptId === action.attemptId && c.date === action.date ? { ...c, note: action.note.trim() } : c) };
    }
    case 'pledge':
      validDay(action.trackerId,action.date);
      return before.pledges.some(p=>p.trackerId===action.trackerId && p.date===action.date)?before:
        {...before,pledges:[...before.pledges,{trackerId:action.trackerId,date:action.date}]};
    case 'review':
      validDay(action.input.trackerId,action.input.date);
      if (!Number.isInteger(action.input.craving) || action.input.craving < 0 || action.input.craving > 10) throw new Error('Craving level must be from 0 to 10.');
      return {...before,reviews:[...before.reviews.filter(r=>r.trackerId!==action.input.trackerId || r.date!==action.input.date),{...action.input,id:action.id}]};
    case 'urge': {
      active(action.input.trackerId);
      if (!Number.isInteger(action.input.intensity) || action.input.intensity < 1 || action.input.intensity > 10) throw new Error('Intensity must be from 1 to 10.');
      return {...before,urges:[...before.urges,{...action.input,id:action.id,at:now,date:today,triggers:[...new Set(action.input.triggers.map(x=>x.trim()).filter(Boolean))],followUp:null,followUpAt:now+15*60000}]};
    }
    case 'answer':
      if (!before.urges.some(u=>u.id===action.urgeId)) throw new Error('This urge could not be found.');
      return {...before,urges:before.urges.map(u=>u.id===action.urgeId?{...u,followUp:action.passed?'passed':'not-yet'}:u)};
    case 'rating':
      if (!before.urges.some(u=>u.id===action.urgeId) || ![...QUIT_TIPS,...before.customTips].some(t=>t.id===action.tipId)) throw new Error('This urge or tip could not be found.');
      return {...before,tipRatings:[...before.tipRatings.filter(r=>r.urgeId!==action.urgeId || r.tipId!==action.tipId),{urgeId:action.urgeId,tipId:action.tipId,helped:action.helped}]};
    case 'tip':
      requireText(action.input.text,'a tip');
      if (!action.input.types.length || action.input.types.some(t=>!QUIT_TYPES.includes(t))) throw new Error('Choose at least one quit type.');
      return {...before,customTips:[...before.customTips,{...action.input,text:action.input.text.trim(),id:action.id}]};
    case 'tipPreference':
      if (![...QUIT_TIPS,...before.customTips].some(t=>t.id===action.tipId)) throw new Error('This tip could not be found.');
      return {...before,tipPreferences:{...before.tipPreferences,[action.tipId]:{...before.tipPreferences[action.tipId],...action.preference}}};
    case 'quote':
      requireText(action.input.text,'a quote');
      return {...before,customQuotes:[...before.customQuotes,{...action.input,text:action.input.text.trim(),author:action.input.author?.trim() || undefined,source:action.input.source?.trim() || undefined,id:action.id}]};
    case 'quotePreference': {
      if (![...QUIT_QUOTES,...before.customQuotes].some(q=>q.id===action.quoteId)) throw new Error('This quote could not be found.');
      const next={...before,quotePreferences:{...before.quotePreferences,[action.quoteId]:{...before.quotePreferences[action.quoteId],...action.preference}}};
      if (!action.preference.hidden) return next;
      return {...next,dailyQuote:next.dailyQuote?.id===action.quoteId?null:next.dailyQuote,sosQuoteId:next.sosQuoteId===action.quoteId?null:next.sosQuoteId,celebrationQuoteId:next.celebrationQuoteId===action.quoteId?null:next.celebrationQuoteId};
    }
    case 'rotateQuote': return settings.quotesEnabled ? rotateQuote(before,action.surface,today) : before;
    case 'celebrate': {
      const t=tracker(action.trackerId);
      if (!milestones(t,now).reached.some(m=>m.id===action.milestoneId)) throw new Error('This milestone has not been reached yet.');
      const key=celebrationKey(t.id,before.attempts,action.milestoneId);
      return before.celebrated.includes(key)?before:{...before,celebrated:[...before.celebrated,key]};
    }
    case 'sos':
      if (!action.trackerId) return {...before,sos:null};
      active(action.trackerId);
      return {...before,sos:!action.restart && before.sos?.trackerId===action.trackerId ? before.sos : {trackerId:action.trackerId,startedAt:now}};
  }
}
