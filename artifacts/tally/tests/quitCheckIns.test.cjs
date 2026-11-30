const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const load=n=>require(path.join(process.env.TALLY_TEST_BUILD,`${n}.js`));
const {checkInUnlockAt,quitCheckInStatus}=load('quitCheckIns');
const {quitMutation:mut}=load('quitMutations'),{parseQuitDate,milestones}=load('quit');
const {DEFAULT_SETTINGS}=load('types'),{emptyQuitData}=load('quitTypes');
const at=(d,t='20:00')=>parseQuitDate(d,t);
const settings={...DEFAULT_SETTINGS};
const {quitCheckInDue,nextQuitCheckInDate}=load('quitSchedule');
const {overallDays}=load('report');
const {planQuitNotifications}=load('quitNotifications');
const input={name:'Caffeine',type:'caffeine',icon:'',color:'#2E6B65',quitAt:at('2026-10-01','12:00'),
  format:null,spend:0,spendPeriod:'day',minutesPerDay:0,reasons:'',photos:[],contacts:[],
  pledgeEnabled:false,reviewEnabled:false,pledgeReminder:null,reviewReminder:null,customMilestones:[]};
const data=()=>mut(emptyQuitData(),{kind:'tracker',id:'t',input},at('2026-10-08'),settings);
const status=(d,time=at('2026-10-08'),date='2026-10-08',s=settings)=>quitCheckInStatus(d,d.trackers[0],date,time,s);
const confirm=(d,time=at('2026-10-08'),date='2026-10-08',s=settings,refrained=true)=>mut(d,{kind:'checkin',trackerId:'t',date,refrained},time,s);

test('per-tracker clock overrides the Settings default and unlocks at the exact minute',()=>{
  const d=mut(emptyQuitData(),{kind:'tracker',id:'t',input:{...input,checkInTime:1290}},at('2026-10-08'),settings);
  assert.equal(status(d,at('2026-10-08','21:29')).locked,true);
  assert.equal(status(d,at('2026-10-08','21:30')).canConfirm,true);
  assert.equal(status(d).unlockLabel,'21:30');
  assert.equal(status(d,at('2026-10-08','21:30')).unlockAt,at('2026-10-08','21:30'));
});
test('overall reports unlock each tracker at its own time rather than the global clock',()=>{
  let d=mut(emptyQuitData(),{kind:'tracker',id:'t',input:{...input,checkInTime:1200}},at('2026-10-08'),settings);
  d=mut(d,{kind:'tracker',id:'early',input:{...input,checkInTime:1080}},at('2026-10-08'),settings);
  const day=(now)=>overallDays([],[],'2026-10-08','2026-10-08','2026-10-08',settings,d,now)[0];
  assert.equal(day(at('2026-10-08','17:59')).total,0);
  assert.equal(day(at('2026-10-08','18:00')).total,1);
  assert.equal(day(at('2026-10-08','20:00')).total,2);
});
test('every-second-day cadence uses calendar dates across daylight savings and leaves off-days unscored',()=>{
  const d=mut(emptyQuitData(),{kind:'tracker',id:'t',input:{...input,checkInFrequency:'interval',checkInEvery:2}},at('2026-10-08'),settings);
  const t=d.trackers[0];
  assert.equal(quitCheckInDue(t,'2026-10-03',settings),true);
  assert.equal(quitCheckInDue(t,'2026-10-04',settings),false);
  assert.equal(quitCheckInDue(t,'2026-10-05',settings),true);
  assert.equal(nextQuitCheckInDate(t,'2026-10-04',settings),'2026-10-05');
  assert.equal(status(d,at('2026-10-08'),'2026-10-04').applicable,false);
  assert.throws(()=>confirm(d,at('2026-10-08'),'2026-10-04'),/No check-in scheduled/);
  const days=overallDays([],[],'2026-10-03','2026-10-05','2026-10-08',settings,d,at('2026-10-08'));
  assert.deepEqual(days.map(day=>day.total),[1,0,1]);
  assert.equal(days[1].value,null);
});
test('custom weekdays and invalid schedule values are handled explicitly',()=>{
  const d=mut(emptyQuitData(),{kind:'tracker',id:'t',input:{...input,checkInFrequency:'weekdays',checkInDays:[1,4]}},at('2026-10-08'),settings);
  assert.equal(status(d).canConfirm,true);
  assert.equal(status(d,at('2026-10-08'),'2026-10-07').applicable,false);
  assert.equal(nextQuitCheckInDate(d.trackers[0],'2026-10-09',settings),'2026-10-12');
  for(const fields of [{checkInTime:1440},{checkInTime:-1},{checkInEvery:0},{checkInEvery:2.5},
    {checkInFrequency:'interval'},{checkInFrequency:'weekdays',checkInDays:[]},{checkInFrequency:'weekdays',checkInDays:[7]},{checkInFrequency:'weekdays',checkInDays:[1,1]}]){
    assert.throws(()=>mut(emptyQuitData(),{kind:'tracker',id:'t',input:{...input,...fields}},at('2026-10-08'),settings));
  }
});
test('changing a cadence retains real saved check-ins and undo history but not note-only off-days',()=>{
  let d=confirm(data(),at('2026-10-08'),'2026-10-02');
  d=mut(d,{kind:'tracker',id:'t',input:{...d.trackers[0],checkInFrequency:'interval',checkInEvery:2}},at('2026-10-08'),settings);
  assert.equal(status(d,at('2026-10-08'),'2026-10-02').canUndo,true);
  d=confirm(d,at('2026-10-08'),'2026-10-02',settings,false);
  assert.equal(status(d,at('2026-10-08'),'2026-10-02').applicable,true);
  const withNote={...d,checkIns:[...d.checkIns,{trackerId:'t',attemptId:'t-initial',date:'2026-10-04',refrained:false,confirmedAt:0,note:'Independent note'}]};
  assert.equal(status(withNote,at('2026-10-08'),'2026-10-04').applicable,false);
  assert.equal(withNote.checkIns.at(-1).note,'Independent note');
});
test('intervals restart with the attempt and honor overnight logical-day clocks',()=>{
  let d=mut(emptyQuitData(),{kind:'tracker',id:'t',input:{...input,checkInFrequency:'interval',checkInEvery:2}},at('2026-10-08'),settings);
  d=mut(d,{kind:'reset',trackerId:'t',at:at('2026-10-06'),note:'',trigger:'',id:'reset'},at('2026-10-08'),settings);
  assert.equal(status(d).canConfirm,true);
  assert.equal(status(d,at('2026-10-08'),'2026-10-07').applicable,false);
  const overnight={...settings,dayEndsAt:240};
  const o=mut(emptyQuitData(),{kind:'tracker',id:'t',input:{...input,quitAt:at('2026-10-02','01:00'),checkInTime:90,checkInFrequency:'interval',checkInEvery:2}},at('2026-10-04','01:00'),overnight);
  assert.equal(status(o,at('2026-10-04','01:29'),'2026-10-03',overnight).locked,true);
  assert.equal(status(o,at('2026-10-04','01:30'),'2026-10-03',overnight).canConfirm,true);
  assert.equal(status(o,at('2026-10-04','01:30'),'2026-10-02',overnight).applicable,false);
});
test('check-in reminders use the custom schedule/time and skip confirmed, archived and disabled trackers',()=>{
  const s={...settings,notifications:true};
  let d=mut(emptyQuitData(),{kind:'tracker',id:'t',input:{...input,checkInTime:1290,checkInFrequency:'interval',checkInEvery:2,checkInReminder:true}},at('2026-10-08'),s);
  const notices=planQuitNotifications({habits:[],logs:[],settings:s,quit:d},at('2026-10-08','19:00')).filter(n=>n.kind==='checkin');
  assert.deepEqual(notices.map(n=>n.date),['2026-10-09','2026-10-11','2026-10-13']);
  assert.ok(notices.every(n=>new Date(n.at).getHours()===21&&new Date(n.at).getMinutes()===30));
  d={...d,checkIns:[{trackerId:'t',attemptId:'t-initial',date:'2026-10-09',refrained:true,confirmedAt:at('2026-10-09','21:30'),note:''}]};
  assert.equal(planQuitNotifications({habits:[],logs:[],settings:s,quit:d},at('2026-10-08')).some(n=>n.kind==='checkin'&&n.date==='2026-10-09'),false);
  assert.equal(planQuitNotifications({habits:[],logs:[],settings:{...s,notifications:false},quit:d},at('2026-10-08')).length,0);
  d={...d,trackers:d.trackers.map(t=>({...t,archived:true}))};
  assert.equal(planQuitNotifications({habits:[],logs:[],settings:s,quit:d},at('2026-10-08')).length,0);
});

test('daily confirmation unlocks exactly at the configured cutoff',()=>{
  assert.equal(status(data(),at('2026-10-08')-1).canConfirm,false);
  assert.equal(status(data()).canConfirm,true);
  assert.equal(status(data()).unlockLabel,'20:00');
  assert.equal(status(data(),at('2026-10-08','19:59')).locked,true);
});
test('backend rejects early, pre-start, future and archived confirmations',()=>{
  assert.throws(()=>confirm(data(),at('2026-10-08')-1),/20:00/);
  for(const date of ['2026-09-30','2026-10-09'])assert.throws(()=>confirm(data(),at('2026-10-08'),date),/tracker started/);
  const d=data();d.trackers[0].archived=true;
  assert.throws(()=>confirm(d),/Restore/);
});
test('confirming is idempotent and does not reset trackers or alter other records',()=>{
  const original=data(),d=confirm(original);
  assert.equal(original.checkIns.length,0);assert.equal(d.checkIns.length,1);
  assert.equal(d.checkIns[0].refrained,true);
  assert.equal(d.checkIns[0].attemptId,'t-initial');
  assert.strictEqual(d.trackers,original.trackers);assert.strictEqual(d.attempts,original.attempts);
  assert.strictEqual(d.urges,original.urges);assert.strictEqual(d.reviews,original.reviews);
  assert.strictEqual(confirm(d,at('2026-10-08','21:00')),d);
});
test('review notes save, edit and clear independently of confirmation',()=>{
  let d=confirm(data());
  const note=n=>({kind:'checkin-note',trackerId:'t',date:'2026-10-08',attemptId:'t-initial',note:n});
  d=mut(d,note(' A calmer evening. '),at('2026-10-08'),settings);
  assert.equal(d.checkIns[0].note,'A calmer evening.');
  d=mut(d,note('Updated'),at('2026-10-08'),settings);
  assert.equal(d.checkIns[0].note,'Updated');
  d=mut(d,note(''),at('2026-10-08'),settings);
  assert.equal(d.checkIns[0].note,'');assert.equal(d.checkIns[0].refrained,true);
  assert.throws(()=>mut(data(),note('Nothing confirmed'),at('2026-10-08'),settings),/Confirm a day/);
  assert.throws(()=>mut(d,note('x'.repeat(10001)),at('2026-10-08'),settings),/10,000/);
});
test('a review opened before day rollover can save its original date afterwards',()=>{
  let d=confirm(data());
  d=mut(d,{kind:'checkin-note',trackerId:'t',date:'2026-10-08',attemptId:'t-initial',note:'Saved after midnight'},at('2026-10-09','00:10'),settings);
  assert.equal(d.checkIns[0].date,'2026-10-08');
  assert.equal(d.checkIns[0].note,'Saved after midnight');
  assert.equal(status(d,at('2026-10-09','00:10'),'2026-10-08').canUndo,true);
});
test('undo preserves notes and can correct a confirmation after changing cutoff later',()=>{
  let d=confirm(data());
  d=mut(d,{kind:'checkin-note',trackerId:'t',date:'2026-10-08',attemptId:'t-initial',note:'Keep this'},at('2026-10-08'),settings);
  const later={...settings,quitCheckInTime:1320};
  assert.equal(status(d,at('2026-10-08','21:00'),'2026-10-08',later).canUndo,true);
  d=confirm(d,at('2026-10-08','21:00'),'2026-10-08',later,false);
  assert.equal(d.checkIns[0].refrained,false);assert.equal(d.checkIns[0].note,'Keep this');
  assert.throws(()=>confirm(d,at('2026-10-08','21:00'),'2026-10-08',later),/22:00/);
  d=confirm(d,at('2026-10-08','22:00'),'2026-10-08',later);
  assert.equal(d.checkIns[0].note,'Keep this');
});
test('overnight Tally day accepts its evening confirmation until day ends at',()=>{
  const s={...settings,dayEndsAt:240};
  assert.equal(status(data(),at('2026-10-09','02:00'),'2026-10-08',s).canConfirm,true);
  assert.equal(confirm(data(),at('2026-10-09','02:00'),'2026-10-08',s).checkIns[0].date,'2026-10-08');
  assert.equal(confirm(data(),at('2026-10-09','04:00'),'2026-10-08',s).checkIns[0].date,'2026-10-08');
});
test('cutoffs before day ends at occur on the following calendar morning',()=>{
  const s={...settings,dayEndsAt:240,quitCheckInTime:60};
  assert.equal(checkInUnlockAt('2026-10-08',s),at('2026-10-09','01:00'));
  assert.equal(status(data(),at('2026-10-09','00:59'),'2026-10-08',s).canConfirm,false);
  assert.equal(status(data(),at('2026-10-09','01:00'),'2026-10-08',s).canConfirm,true);
});
test('spring-forward skipped cutoff unlocks at the next valid minute',()=>{
  const s={...settings,quitCheckInTime:150};
  assert.equal(checkInUnlockAt('2026-10-04',s),at('2026-10-04','03:00'));
  const overnight={...s,dayEndsAt:240};
  assert.equal(checkInUnlockAt('2026-10-03',overnight),at('2026-10-04','03:00'));
});
test('autumn repeated cutoff opens once and stays open during the repeated hour',()=>{
  const s={...settings,quitCheckInTime:150};
  assert.equal(checkInUnlockAt('2026-04-05',s),Date.parse('2026-04-05T02:30:00+11:00'));
  const d=data();d.trackers[0].quitAt=at('2026-04-01','12:00');
  assert.equal(status(d,Date.parse('2026-04-05T02:15:00+10:00'),'2026-04-05',s).locked,false);
});
test('new attempts do not reuse prior attempt confirmations and retain old notes',()=>{
  let d=confirm(data());
  d=mut(d,{kind:'checkin-note',trackerId:'t',date:'2026-10-08',attemptId:'t-initial',note:'Previous attempt'},at('2026-10-08'),settings);
  d=mut(d,{kind:'reset',trackerId:'t',at:at('2026-10-08','21:00'),id:'new-attempt',note:'',trigger:''},at('2026-10-08','21:00'),settings);
  assert.equal(status(d,at('2026-10-08','21:00')).record,undefined);
  d=confirm(d,at('2026-10-08','21:00'));
  assert.equal(d.checkIns.length,2);assert.equal(d.checkIns[0].note,'Previous attempt');
  assert.equal(status(d,at('2026-10-08','21:00')).record.attemptId,'new-attempt');
});
test('legacy missing check-ins/default cutoff and invalid settings are handled explicitly',()=>{
  const d=data();delete d.checkIns;
  const legacy={...settings};delete legacy.quitCheckInTime;
  assert.equal(status(d,at('2026-10-08'),'2026-10-08',legacy).canConfirm,true);
  assert.equal(confirm(d).checkIns.length,1);
  for(const quitCheckInTime of [-1,1440,NaN,1.5])assert.throws(()=>checkInUnlockAt('2026-10-08',{...settings,quitCheckInTime}),/valid/);
  assert.throws(()=>checkInUnlockAt('2026-02-30',settings));
  assert.throws(()=>status(data(),Infinity));
});
test('days before the tracker began are not applicable and missing days are never assumed relapses',()=>{
  const d=data();d.trackers[0].quitAt=at('2026-10-08','12:00');
  assert.equal(status(d,at('2026-10-08'),'2026-10-07').applicable,false);
  assert.equal(status(data(),at('2026-10-08'),'2026-10-07').record,undefined);
  assert.equal(data().attempts.length,1);
});
test('each tracker has independent confirmations and notes on the same day',()=>{
  let d=mut(data(),{kind:'tracker',id:'other',input:{...input,name:'Other'}},at('2026-10-08'),settings);
  d=confirm(d);
  assert.equal(quitCheckInStatus(d,d.trackers.find(t=>t.id==='other'),'2026-10-08',at('2026-10-08'),settings).record,undefined);
  d=mut(d,{kind:'checkin',trackerId:'other',date:'2026-10-08',refrained:true},at('2026-10-08'),settings);
  d=mut(d,{kind:'checkin-note',trackerId:'other',attemptId:'other-initial',date:'2026-10-08',note:'Only other'},at('2026-10-08'),settings);
  assert.equal(status(d).record.note,'');
  d=confirm(d,at('2026-10-08'),'2026-10-08',settings,false);
  assert.equal(quitCheckInStatus(d,d.trackers.find(t=>t.id==='other'),'2026-10-08',at('2026-10-08'),settings).record.refrained,true);
  assert.equal(d.checkIns.find(c=>c.trackerId==='other').note,'Only other');
});
test('past days can be confirmed, annotated and corrected without unlocking today',()=>{
  const time=at('2026-10-08','01:00');
  let d=confirm(data(),time,'2026-10-06');
  assert.equal(d.checkIns[0].date,'2026-10-06');assert.equal(d.checkIns[0].confirmedAt,time);
  assert.equal(status(d,time).canConfirm,false);
  d=mut(d,{kind:'checkin-note',trackerId:'t',attemptId:'t-initial',date:'2026-10-06',note:'Remembered yesterday'},time,settings);
  d=confirm(d,time,'2026-10-06',settings,false);
  assert.equal(d.checkIns[0].note,'Remembered yesterday');
  d=confirm(d,time,'2026-10-06');
  assert.equal(d.checkIns[0].refrained,true);assert.equal(d.checkIns[0].note,'Remembered yesterday');
  assert.equal(d.trackers[0].quitAt,input.quitAt);assert.equal(d.attempts.length,1);
});
test('backdating after a reset uses the historical attempt, not the new counter',()=>{
  const time=at('2026-10-08');
  let d=mut(data(),{kind:'reset',trackerId:'t',at:at('2026-10-07','21:00'),id:'new',note:'',trigger:''},time,settings);
  assert.equal(status(d,time,'2026-10-06').attemptId,'t-initial');
  d=confirm(d,time,'2026-10-06');
  assert.equal(d.checkIns[0].attemptId,'t-initial');
  assert.equal(status(d).record,undefined);
  assert.equal(status(d,time,'2026-10-07').attemptId,'new');
  assert.equal(d.trackers[0].quitAt,at('2026-10-07','21:00'));
  assert.throws(()=>confirm(d,time,'2026-09-30'),/tracker started/);
});
test('a saved historical day keeps its original attempt and note after a same-day reset',()=>{
  let d=confirm(data(),at('2026-10-07'),'2026-10-07');
  d=mut(d,{kind:'checkin-note',trackerId:'t',attemptId:'t-initial',date:'2026-10-07',note:'Original record'},at('2026-10-07'),settings);
  d=mut(d,{kind:'reset',trackerId:'t',at:at('2026-10-07','21:00'),id:'new',note:'',trigger:''},at('2026-10-08'),settings);
  assert.equal(status(d,at('2026-10-08'),'2026-10-07').record.note,'Original record');
  d=confirm(d,at('2026-10-08'),'2026-10-07',settings,false);
  assert.equal(d.checkIns[0].attemptId,'t-initial');assert.equal(d.checkIns[0].note,'Original record');
});
test('built-in and custom milestones advance through one chronological sequence',()=>{
  const t={...data().trackers[0],customMilestones:[{id:'event',label:'Personal event',targetDate:'2026-10-05',amount:1,unit:'days'}]};
  assert.equal(milestones(t,at('2026-10-04','12:00')).next.label,'Personal event');
  assert.equal(milestones(t,at('2026-10-05','00:00')).next.label,'5 days');
  assert.equal(milestones(t,at('2026-10-06','12:00')).next.label,'7 days');
  assert.equal(milestones(t,at('2026-10-08','12:00')).next.label,'10 days');
  assert.equal(milestones(t,at('2026-10-11','12:00')).next.label,'2 weeks');
});
