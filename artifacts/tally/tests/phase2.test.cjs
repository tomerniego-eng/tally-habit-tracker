const test = require('node:test');
const assert = require('node:assert/strict');
const { join } = require('node:path');
const build = process.env.TALLY_TEST_BUILD;
const p = require(join(build, 'phase2.js'));
const { getProgress, isScheduled, periodBounds, effectiveDate } = require(join(build, 'calculations.js'));
const { DEFAULT_SETTINGS } = require(join(build, 'types.js'));
const h = { id:'h', name:'Read', icon:'📚', color:'#2E6B65', type:'build', target:3, unit:'minutes', period:'weekly', days:[0,1,2,3,4,5,6], increment:1,
  timeOfDay:'Anytime', startDate:'2026-10-01', why:'', archived:false, inactivePeriods:[], order:0, sample:false };
const log = (date,amount=1,extra={}) => ({id:date,habitId:'h',date,amount,note:'',skipped:false,createdAt:1,...extra});
const now = new Date(2026,9,7,10,0).getTime();
const session = (extra={}) => ({id:'timer-one',habitId:'h',date:'2026-10-07',unit:'minutes',mode:'stopwatch',durationMs:0,accumulatedMs:0,resumedAt:1000,state:'running',...extra});
const r = (extra={}) => ({id:'r',habitId:'h',enabled:true,days:[0,1,2,3,4,5,6],kind:'fixed',time:720,from:540,to:1020,every:60,...extra});
const data = (extra={}) => ({habits:[{...h,period:'daily'}],logs:[],settings:{...DEFAULT_SETTINGS,notifications:true},reminders:[r()],timer:null,...extra});

test('weekly countdown uses selected Wednesday, not wall-clock today',()=>{
 const selected='2026-10-07';
 const progress=getProgress(h,[log(selected)],selected,'2026-10-10',DEFAULT_SETTINGS);
 assert.equal(p.periodLabel(h,progress,selected),'5 days left');
});
test('period countdown includes the selected day and final-day singular',()=>{
 for(const [date,label] of [['2026-10-05','7 days left'],['2026-10-08','4 days left'],['2026-10-10','2 days left'],['2026-10-11','1 day left']])
  assert.equal(p.periodLabel(h,getProgress(h,[],date,'2026-10-12',DEFAULT_SETTINGS),date),label);
});
test('Thursday at 1am in Sydney offers Thursday through Sunday',()=>{
 const date=effectiveDate(new Date(2026,9,8,1,0),0);
 assert.equal(date,'2026-10-08');
 assert.equal(p.periodLabel(h,getProgress(h,[],date,date,DEFAULT_SETTINGS),date),'4 days left');
});
test('weekly visibility follows explicit start date, not creation date or period bounds',()=>{
 const createdThursday={...h,startDate:'2026-10-08'};
 assert.equal(isScheduled(createdThursday,'2026-10-07'),false);
 assert.equal(isScheduled(createdThursday,'2026-10-08'),true);
 const fromMonday={...createdThursday,startDate:periodBounds('2026-10-08','weekly',1).start};
 assert.equal(fromMonday.startDate,'2026-10-05');
 assert.equal(isScheduled(fromMonday,'2026-10-07'),true);
 assert.equal(isScheduled(fromMonday,'2026-10-04'),false);
 assert.equal(getProgress(fromMonday,[log('2026-10-07')],'2026-10-08','2026-10-08',DEFAULT_SETTINGS).total,1);
});
test('period start shortcuts respect custom week start and month/year boundaries',()=>{
 assert.equal(periodBounds('2026-10-08','weekly',0).start,'2026-10-04');
 assert.equal(periodBounds('2026-10-08','monthly').start,'2026-10-01');
 assert.equal(periodBounds('2026-10-08','yearly').start,'2026-01-01');
});
test('later completion marks the whole week done without moving logged amounts',()=>{
 const logs=[log('2026-10-07',1),log('2026-10-09',2)];
 const earlier=getProgress(h,logs,'2026-10-07','2026-10-09',DEFAULT_SETTINGS);
 assert.equal(earlier.total,1);
 assert.equal(earlier.ratio,1);
 assert.equal(p.periodLabel(h,earlier,'2026-10-07'),'Done this week');
 assert.equal(p.periodLabel(h,getProgress(h,logs,'2026-10-09','2026-10-09',DEFAULT_SETTINGS),'2026-10-09'),'Done this week');
});
test('monthly and yearly completions have their own Done wording',()=>{
 for(const [period,done,left] of [['monthly','Done this month','25 days left'],['yearly','Done this year','86 days left']]){
  const habit={...h,period};
  assert.equal(p.periodLabel(habit,getProgress(habit,[],'2026-10-07','2026-10-07',DEFAULT_SETTINGS),'2026-10-07'),left);
  assert.equal(p.periodLabel(habit,getProgress(habit,[log('2026-10-07',3)],'2026-10-07','2026-10-07',DEFAULT_SETTINGS),'2026-10-07'),done);
 }
});
test('countdown handles leap February and custom Sunday week start',()=>{
 const habit={...h,period:'monthly',startDate:'2024-02-01'};
 assert.equal(p.periodLabel(habit,getProgress(habit,[],'2024-02-28','2024-03-01',DEFAULT_SETTINGS),'2024-02-28'),'2 days left');
 const settings={...DEFAULT_SETTINGS,weekStartsOn:0};
 assert.equal(p.periodLabel(h,getProgress(h,[],'2026-10-07','2026-10-07',settings),'2026-10-07'),'4 days left');
});
test('daily cards unchanged, skips and inactive periods stay neutral',()=>{
 assert.equal(p.periodLabel({...h,period:'daily'},getProgress({...h,period:'daily'},[],'2026-10-07','2026-10-07',DEFAULT_SETTINGS),'2026-10-07'),null);
 assert.equal(p.periodLabel(h,getProgress(h,[log('2026-10-07',0,{skipped:true})],'2026-10-07','2026-10-07',DEFAULT_SETTINGS),'2026-10-07'),'Skipped');
 const habit={...h,inactivePeriods:[{start:'2026-10-06',end:'2026-10-07',reason:'archive'}]};
 assert.equal(p.periodLabel(habit,getProgress(habit,[],'2026-10-07','2026-10-07',DEFAULT_SETTINGS),'2026-10-07'),'Paused period');
});
test('limit reaching maximum is not Done before period end',()=>{
 const habit={...h,type:'limit'};
 assert.equal(p.periodLabel(habit,getProgress(habit,[log('2026-10-07',3)],'2026-10-07','2026-10-07',DEFAULT_SETTINGS),'2026-10-07'),'5 days left');
 assert.equal(p.periodLabel(habit,getProgress(habit,[log('2026-10-07',3)],'2026-10-11','2026-10-12',DEFAULT_SETTINGS),'2026-10-11'),'Done this week');
});
test('elapsed uses persisted timestamp across background and restart',()=>{
 const t=JSON.parse(JSON.stringify(session()));
 assert.equal(p.timerElapsed(t,61000),60000);
 assert.equal(p.timerElapsed(t,3601000),3600000);
});
test('pause freezes elapsed and resume excludes paused time',()=>{
 const paused=p.pauseTimer(session(),11000);
 assert.equal(p.timerElapsed(paused,999000),10000);
 const resumed=p.resumeTimer(paused,101000);
 assert.equal(p.timerElapsed(resumed,106000),15000);
 assert.equal(p.timerElapsed(p.resumeTimer(resumed,200000),106000),15000);
});
test('countdown clamps elapsed and deadline respects pause/resume',()=>{
 const t=session({mode:'countdown',durationMs:60000});
 assert.equal(p.timerDeadline(t),61000);
 assert.equal(p.timerElapsed(t,100000),60000);
 const paused=p.pauseTimer(t,11000);
 assert.equal(p.timerDeadline(paused),null);
 const resumed=p.resumeTimer(paused,101000);
 assert.equal(p.timerDeadline(resumed),151000);
 assert.equal(p.resumeTimer(p.pauseTimer(t,90000),100000).state,'review');
});
test('clock moving backwards never adds negative elapsed',()=>{
 assert.equal(p.timerElapsed(session({accumulatedMs:1000}),0),1000);
});
test('minute/hour aliases and fractional conversion',()=>{
 for(const u of ['minute','minutes','MIN','mins']) assert.equal(p.timeUnit(u),'minutes');
 for(const u of ['hour','hours','hr','hrs','h']) assert.equal(p.timeUnit(u),'hours');
 assert.equal(p.timeUnit('books'),null);
 assert.equal(p.timerAmount(session(),31000),0.5);
 assert.equal(p.timerAmount(session({unit:'hours'}),1801000),0.5);
 assert.equal(p.timerAmount(session({unit:'hours'}),31000),0.0083);
});
test('finish freezes review and cannot resume accidentally',()=>{
 const t=p.pauseTimer(session(),61000,true);
 assert.equal(t.state,'review'); assert.equal(p.timerElapsed(t,100000),60000);
 assert.throws(()=>p.resumeTimer(t,100000),/Save or discard/);
});
test('review save logs adjusted amount once on original selected date',()=>{
 const before=data({timer:session({state:'review',resumedAt:null,accumulatedMs:30000,date:'2026-10-06'}),logs:[log('2026-10-06',0,{skipped:true})]});
 const after=p.finishTimerData(before,0.75,' adjusted ',now);
 assert.equal(after.timer,null);
 assert.equal(after.logs.at(-1).date,'2026-10-06'); assert.equal(after.logs.at(-1).amount,0.75);
 assert.equal(after.logs.at(-1).note,'adjusted'); assert.equal(after.logs[0].skipped,false);
 assert.throws(()=>p.finishTimerData(after,0.75,'',now),/Finish the timer/);
 assert.equal(before.logs.length,1); assert.equal(before.timer.state,'review');
});
test('review save rejects invalid amounts and unavailable dates without mutation',()=>{
 const before=data({timer:session({state:'review',resumedAt:null})});
 for(const n of [0,-1,NaN,Infinity]) assert.throws(()=>p.finishTimerData(before,n,'',now),/positive amount/);
 assert.throws(()=>p.finishTimerData({...before,timer:{...before.timer,date:'2026-10-09'}},1,'',now),/no longer active/);
 assert.throws(()=>p.finishTimerData({...before,habits:[]},1,'',now),/no longer exists/);
 assert.equal(before.timer.state,'review');
});
test('reminder validation rejects invalid days, times, ranges and intervals',()=>{
 for(const extra of [{days:[]},{days:[1,1]},{days:[9]},{time:1440},{time:-1},{kind:'interval',from:100,to:90},{kind:'interval',every:0},{kind:'interval',every:1.5}]){
  assert.throws(()=>p.validateReminder(r(extra)));
 }
 assert.doesNotThrow(()=>p.validateReminder(r({kind:'interval',from:0,to:1439,every:1})));
});
test('fixed notifications are future local dates only',()=>{
 const plan=p.planReminders(data(),now,64,2);
 assert.equal(plan.length,2); assert.equal(plan[0].at,new Date(2026,9,7,12).getTime());
 assert.equal(plan[1].at,new Date(2026,9,8,12).getTime());
 assert.equal(p.planReminders(data({reminders:[r({time:540})]}),now,64,1).length,0);
});
test('hourly reminder window includes end and respects weekdays',()=>{
 const plan=p.planReminders(data({reminders:[r({kind:'interval',days:[3]})]}),now,64,2);
 assert.equal(plan.length,7); // 11am through 5pm, after now10am.
 assert.equal(new Date(plan[0].at).getHours(),11);
 assert.equal(new Date(plan.at(-1).at).getHours(),17);
});
test('completed and skipped habits remove today reminders but retain future periods',()=>{
 assert.equal(p.planReminders(data({logs:[log('2026-10-07',3)]}),now,64,2).length,1);
 assert.equal(p.planReminders(data({logs:[log('2026-10-07',0,{skipped:true})]}),now,64,2).length,1);
});
test('future limit reminders remain scheduled before success is knowable',()=>{
 assert.equal(p.planReminders(data({habits:[{...h,period:'daily',type:'limit'}]}),now,64,2).length,2);
});
test('inactive, unscheduled and prestart days generate no reminders',()=>{
 assert.equal(p.planReminders(data({habits:[{...h,period:'daily',days:[1]}]}),now,64,2).length,0);
 assert.equal(p.planReminders(data({habits:[{...h,period:'daily',startDate:'2026-10-09'}]}),now,64,2).length,0);
 assert.equal(p.planReminders(data({habits:[{...h,period:'daily',archived:true,inactivePeriods:[{start:'2026-10-07',end:null,reason:'archive'}]}]}),now,64,2).length,0);
});
test('master off, disabled reminder and zero capacity do not schedule',()=>{
 assert.deepEqual(p.planReminders(data({settings:DEFAULT_SETTINGS}),now),[]);
 assert.deepEqual(p.planReminders(data({reminders:[r({enabled:false})]}),now),[]);
 assert.deepEqual(p.planReminders(data(),now,0),[]);
});
test('unlimited definitions preserved while earliest OS64 slots are bounded',()=>{
 const before=data({reminders:Array.from({length:100},(_,i)=>r({id:`r${i}`,kind:'interval',from:0,to:1439,every:1}))});
 const plan=p.planReminders(before,now);
 assert.equal(plan.length,64); assert.equal(before.reminders.length,100);
 assert.ok(plan.every(x=>x.at===new Date(2026,9,7,10,1).getTime()));
 assert.equal(p.planReminders(before,now,63).length,63);
});
test('reminder local scheduling skips nonexistent spring-forward times',()=>{
 const before=data({reminders:[r({time:150,days:[0]})]});
 assert.equal(p.planReminders(before,new Date(2026,9,3,12).getTime(),64,2).length,0);
 const fall=data({habits:[{...h,period:'daily',startDate:'2026-04-01'}],reminders:[r({time:150,days:[0]})]});
 const plan=p.planReminders(fall,new Date(2026,3,4,12).getTime(),64,2);
 assert.equal(plan.length,1); assert.equal(new Date(plan[0].at).getHours(),2);
});
test('day boundary applies to habit eligibility while reminder weekdays stay local',()=>{
 const before=data({habits:[{...h,period:'daily',days:[2]}],settings:{...DEFAULT_SETTINGS,notifications:true,dayEndsAt:180},reminders:[r({time:60,days:[3]})]});
 const plan=p.planReminders(before,new Date(2026,9,6,23).getTime(),64,2);
 assert.equal(plan.length,1); assert.equal(new Date(plan[0].at).getDay(),3);
});
