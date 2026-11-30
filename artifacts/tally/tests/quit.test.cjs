const test=require('node:test'), assert=require('node:assert/strict'), path=require('node:path');
const load=n=>require(path.join(process.env.TALLY_TEST_BUILD,`${n}.js`));
const calc=load('quit'), {quitMutation:mut,rotateQuote,validateQuitTracker}=load('quitMutations');
const {QUIT_PRESETS,QUIT_TIPS,QUIT_QUOTES,RECOVERY_TIMELINES}=load('quitContent');
const {emptyQuitData}=load('quitTypes'), {DEFAULT_SETTINGS}=load('types');
const {planQuitNotifications}=load('quitNotifications'), {planAllReminders}=load('noticePlan');
const at=(d,t='12:00')=>calc.parseQuitDate(d,t);
const now=at('2026-10-08');
const input=(over={})=>({type:'porn',name:'Porn',icon:'🌱',color:'#2E6B65',quitAt:at('2026-10-01'),format:null,
  spend:70,spendPeriod:'week',minutesPerDay:60,reasons:'More time',photos:[],contacts:[],
  pledgeEnabled:true,reviewEnabled:true,pledgeReminder:480,reviewReminder:1200,customMilestones:[],...over});
const tracker=(over={})=>({...input(),id:'t',order:0,archived:false,...over});
const data=()=>mut(emptyQuitData(),{kind:'tracker',input:input(),id:'t'},now,DEFAULT_SETTINGS);
const run=(before,action,time=now,settings=DEFAULT_SETTINGS)=>mut(before,action,time,settings);
const app=(quit=data(),settings={...DEFAULT_SETTINGS,notifications:true})=>({habits:[],logs:[],reminders:[],timer:null,settings,quit});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
test('Today drag reorders visible quit trackers without moving hidden-date or archived slots',()=>{
  let d=data();
  for(const id of ['hidden','a','b','old'])d=run(d,{kind:'tracker',id,input:input({name:id})});
  d=run(d,{kind:'archive',trackerId:'old',archived:true});
  const original=freeze(d), sorted=q=>[...q.trackers].sort((a,b)=>a.order-b.order).map(t=>t.id);
  const after=run(original,{kind:'order-visible',ids:['b','t']});
  assert.deepEqual(sorted(after),['b','hidden','a','t','old']);
  assert.deepEqual(sorted(original),['t','hidden','a','b','old']);
  assert.strictEqual(after.checkIns,original.checkIns);assert.strictEqual(after.attempts,original.attempts);
  assert.strictEqual(after.urges,original.urges);
  assert.equal(after.trackers.find(t=>t.id==='old').archived,true);
  assert.deepEqual(sorted(run(after,{kind:'order-visible',ids:['t','b']})),sorted(original));
  assert.deepEqual(sorted(run(after,{kind:'order-visible',ids:[]})),sorted(after));
  assert.throws(()=>run(original,{kind:'order-visible',ids:['t','t']}),/invalid/);
  assert.throws(()=>run(original,{kind:'order-visible',ids:['unknown']}),/could not be found/);
  assert.throws(()=>run(original,{kind:'order-visible',ids:['old','t']}),/Restore/);
});
test('ID-based moves use the latest order and leave all tracker histories intact',()=>{
  let d=run(data(),{kind:'tracker',id:'b',input:input({name:'B'})});
  d=run(d,{kind:'tracker',id:'c',input:input({name:'C'})});
  d=run(d,{kind:'tracker',id:'old',input:input({name:'Archived'})});
  d=run(d,{kind:'archive',trackerId:'old',archived:true});
  const original=d,sorted=d=>[...d.trackers].sort((a,b)=>a.order-b.order).map(t=>t.id);
  d=run(d,{kind:'move',trackerId:'t',direction:1});
  assert.deepEqual(sorted(d),['b','t','c','old']);
  d=run(d,{kind:'move',trackerId:'t',direction:1});
  assert.deepEqual(sorted(d),['b','c','t','old']);
  assert.strictEqual(run(d,{kind:'move',trackerId:'t',direction:1}),d);
  d=run(d,{kind:'move',trackerId:'t',direction:-1});
  assert.deepEqual(sorted(d),['b','t','c','old']);
  assert.strictEqual(d.attempts,original.attempts);assert.strictEqual(d.checkIns,original.checkIns);
  assert.strictEqual(d.urges,original.urges);assert.equal(d.trackers.find(t=>t.id==='t').quitAt,input().quitAt);
  assert.throws(()=>run(d,{kind:'move',trackerId:'old',direction:-1}),/Restore/);
  assert.throws(()=>run(d,{kind:'move',trackerId:'missing',direction:1}),/could not be found/);
  assert.throws(()=>run(d,{kind:'move',trackerId:'t',direction:0}),/move up or move down/);
  assert.deepEqual(sorted(original),['t','b','c','old']);
});
test('permanent deletion removes only the selected tracker and its entire saved history',()=>{
  let d=run(data(),{kind:'tracker',id:'other',input:input({name:'Other'})});
  d=run(d,{kind:'checkin',trackerId:'t',date:'2026-10-06',refrained:true});
  d=run(d,{kind:'checkin-note',trackerId:'t',attemptId:'t-initial',date:'2026-10-06',note:'Owned note'});
  d=run(d,{kind:'urge',id:'owned-urge',input:{trackerId:'t',intensity:5,triggers:['stress'],resisted:true,note:'Owned'}});
  d=run(d,{kind:'urge',id:'other-urge',input:{trackerId:'other',intensity:4,triggers:[],resisted:true,note:'Keep'}});
  d=run(d,{kind:'rating',urgeId:'owned-urge',tipId:QUIT_TIPS[0].id,helped:true});
  d=run(d,{kind:'rating',urgeId:'other-urge',tipId:QUIT_TIPS[0].id,helped:true});
  d={...d,pledges:[{trackerId:'t',date:'2026-10-06'},{trackerId:'other',date:'2026-10-06'}],
    reviews:[{trackerId:'t',id:'owned-review'},{trackerId:'other',id:'keep-review'}],
    celebrated:['t-initial:day-1','t:legacy','other-initial:day-1','t-longer:day-1'],
    sos:{trackerId:'t',startedAt:now},sosQuoteId:'old-quote'};
  const snapshot=JSON.stringify(d),after=run(d,{kind:'delete',trackerId:'t'});
  assert.equal(JSON.stringify(d),snapshot);
  assert.deepEqual(after.trackers.map(t=>[t.id,t.order]),[['other',0]]);
  for(const key of ['attempts','pledges','reviews','urges','checkIns'])assert.ok(after[key].every(r=>r.trackerId!=='t'),key);
  assert.deepEqual(after.urges.map(u=>u.id),['other-urge']);
  assert.deepEqual(after.tipRatings.map(r=>r.urgeId),['other-urge']);
  assert.deepEqual(after.celebrated,['other-initial:day-1','t-longer:day-1']);
  assert.equal(after.sos,null);assert.equal(after.sosQuoteId,null);
  assert.strictEqual(after.customTips,d.customTips);assert.strictEqual(after.tipPreferences,d.tipPreferences);
  assert.strictEqual(after.customQuotes,d.customQuotes);
  assert.ok(planQuitNotifications(app(d),now).some(n=>n.trackerId==='t'));
  assert.ok(planQuitNotifications(app(after),now).every(n=>n.trackerId!=='t'));
  assert.throws(()=>run(after,{kind:'delete',trackerId:'t'}),/could not be found/);
});
test('archived trackers can be deleted while another tracker SOS and legacy data remain intact',()=>{
  let d=run(data(),{kind:'tracker',id:'other',input:input({name:'Other'})});
  d=run(d,{kind:'archive',trackerId:'t',archived:true});
  d={...d,sos:{trackerId:'other',startedAt:now},sosQuoteId:'keep'};delete d.checkIns;
  const after=run(d,{kind:'delete',trackerId:'t'});
  assert.deepEqual(after.checkIns,[]);assert.deepEqual(after.sos,d.sos);
  assert.equal(after.sosQuoteId,'keep');assert.equal(after.trackers[0].id,'other');
});
function freeze(d) { if(d && typeof d==='object') { Object.freeze(d); for(const v of Object.values(d)) freeze(v); } return d; }

test('all 17 presets plus custom have eight practical, correctly typed tips',()=>{
  assert.equal(QUIT_PRESETS.length,18);
  for(const p of QUIT_PRESETS) {
    const tips=QUIT_TIPS.filter(t=>t.types.includes(p.type));
    assert.equal(tips.length,8,p.type); assert.ok(tips.every(t=>t.text.length>25 && t.triggers.length && t.times.length));
  }
  assert.equal(new Set(QUIT_TIPS.map(t=>t.id)).size,144);
});
test('100 original quotes are themed and unattributed',()=>{
  assert.equal(QUIT_QUOTES.length,100);
  assert.equal(new Set(QUIT_QUOTES.map(q=>q.id)).size,100);
  assert.ok(QUIT_QUOTES.every(q=>q.text.length && !q.author && q.themes.length));
});
test('five cautious recovery timelines include alcohol safety warning',()=>{
  assert.equal(Object.keys(RECOVERY_TIMELINES).length,5);
  assert.match(RECOVERY_TIMELINES.alcohol[0].text,/doctor/);
  assert.match(RECOVERY_TIMELINES.alcohol[0].text,/medically risky/);
});
test('local date/time parsing permits decades and dates before Unix epoch',()=>{
  const old=at('1956-02-29','04:12');
  assert.deepEqual(calc.quitDateFields(old),{date:'1956-02-29',time:'04:12'});
  assert.ok(old<0); assert.doesNotThrow(()=>validateQuitTracker(input({quitAt:old}),now));
});
for(const [d,t] of [['2026-02-30','12:00'],['2026-10-08','24:00'],['2026-10-08','7:00'],['bad','12:00'],['2026-10-04','02:30']])
  test(`invalid or nonexistent local datetime ${d} ${t} rejects`,()=>assert.throws(()=>at(d,t)));
test('calendar counter accounts for leap years, including non-leap century',()=>{
  assert.equal(calc.elapsedQuit(at('2020-01-01'),at('2024-01-01')).totalDays,1461);
  assert.equal(calc.elapsedQuit(at('1900-01-01'),at('1901-01-01')).totalDays,365);
  assert.deepEqual(calc.elapsedQuit(at('2020-02-29'),at('2024-02-29')),{
    years:4,months:0,days:0,hours:0,minutes:0,seconds:0,totalDays:1461,totalHours:35064,
  });
});
test('year and month milestones clamp leap day and month end',()=>{
  assert.equal(calc.calendarAt(at('2024-02-29'),1,'years'),at('2025-02-28'));
  assert.equal(calc.calendarAt(at('2024-01-31'),1,'months'),at('2024-02-29'));
  assert.equal(calc.calendarAt(at('2024-01-31'),2,'months'),at('2024-03-31'));
});
test('spring DST is one calendar day but 23 elapsed hours',()=>{
  const start=at('2026-10-04','01:30'), end=at('2026-10-05','01:30');
  assert.equal(calc.calendarDays(start,end),1);
  assert.equal(calc.elapsedQuit(start,end).totalHours,23);
  assert.equal(calc.calendarAt(start,1,'days'),end);
  near(calc.elapsedCalendarDays(start,end),1);
  near(calc.savings(tracker({quitAt:start,spend:24,spendPeriod:'day'}),end).saved,24);
});
test('fall DST is one calendar day but 25 elapsed hours',()=>{
  const start=at('2026-04-05','01:30'), end=at('2026-04-06','01:30');
  assert.equal(calc.calendarDays(start,end),1); assert.equal(calc.elapsedQuit(start,end).totalHours,25);
});
test('calendar day counter waits until actual quit time on selected day',()=>{
  assert.equal(calc.calendarDays(at('2026-10-01','14:00'),at('2026-10-02','13:59')),0);
  assert.equal(calc.calendarDays(at('2026-10-01','14:00'),at('2026-10-02','14:00')),1);
});
test('counter remainder ticks seconds and never goes negative',()=>{
  const start=at('2026-10-01','12:00'), end=start+2*86400000+3661000;
  const e=calc.elapsedQuit(start,end); assert.deepEqual([e.totalDays,e.hours,e.minutes,e.seconds],[2,1,1,1]);
  assert.equal(calc.elapsedQuit(start,start-5000).totalHours,0);
  assert.equal(calc.formatCounter(start,'days',end).detail,'1 hr 1 min 1 sec');
});
test('all three counter formats have clean thousands separators',()=>{
  const start=at('2000-01-01'), end=at('2010-01-01');
  assert.equal(calc.formatCounter(start,'days',end).main,'3,653 days');
  assert.equal(calc.formatCounter(start,'hours',end).main,'87,672 hours');
  assert.equal(calc.formatCounter(start,'calendar',end).main,'10 years');
});
test('calendar format uses total days below one year',()=>{
  assert.equal(calc.formatCounter(at('2026-01-01'),'calendar',at('2026-07-01')).main,'181 days');
});

test('weeks format uses physical elapsed days and saved choices never reset tracking history',()=>{
  const start=at('2026-09-01'),end=start+(15*86400+3661)*1000;
  assert.deepEqual(calc.formatCounter(start,'weeks',end),{main:'2 weeks',detail:'1 day · 1 hr 1 min 1 sec'});
  const original=data(),tracker=original.trackers[0];
  const changed=run(original,{kind:'format',trackerId:tracker.id,format:'weeks'});
  assert.equal(changed.trackers.find(t=>t.id===tracker.id).format,'weeks');
  assert.equal(changed.trackers.find(t=>t.id===tracker.id).quitAt,tracker.quitAt);
  for(const k of ['attempts','checkIns','urges']) assert.deepEqual(changed[k],original[k]);
  assert.equal(run(changed,{kind:'format',trackerId:tracker.id,format:'hours'}).trackers.find(t=>t.id===tracker.id).format,'hours');
});
test('daily/weekly saved spend are equivalent and calendar projections are leap-aware',()=>{
  const start=at('2024-02-01'), end=at('2024-02-11');
  const a=calc.savings(tracker({quitAt:start,spend:70,spendPeriod:'week'}),end);
  const b=calc.savings(tracker({quitAt:start,spend:10,spendPeriod:'day'}),end);
  assert.deepEqual(a,b); near(a.saved,100); near(a.monthly,290); near(a.yearly,3660);
  near(a.reclaimedHours,10); near(a.reclaimedDays,10/24);
});
test('fractional and large savings remain finite and negative elapsed is zero',()=>{
  const t=tracker({quitAt:now,spend:10000000,spendPeriod:'day',minutesPerDay:1440});
  const v=calc.savings(t,now+43200000); near(v.saved,5000000); near(v.reclaimedHours,12);
  near(calc.savings(t,now-5000).saved,0);
});
test('milestone set includes 9 months, every year, and all thousand-day multiples',()=>{
  const t=tracker({quitAt:at('1960-01-01')});
  const m=calc.milestones(t,now);
  assert.ok(m.all.some(x=>x.id==='month-9'));
  assert.ok(m.all.some(x=>x.id==='year-11' && x.reached && !x.major));
  assert.ok(m.all.some(x=>x.id==='year-65' && x.major && x.reached));
  assert.ok(m.all.some(x=>x.id==='year-70' && x.major && !x.reached));
  assert.equal(m.reached.filter(x=>x.id.startsWith('thousand-')).length,Math.floor(calc.calendarDays(t.quitAt,now)/1000));
  assert.ok(m.all.some(x=>x.id==='thousand-25'));
});
test('custom milestones use calendar months rather than thirty-day multipliers',()=>{
  const t=tracker({quitAt:at('2024-01-31'),customMilestones:[{id:'c',label:'My month',amount:1,unit:'months'}]});
  const m=calc.milestones(t,at('2024-02-29'));
  assert.equal(m.reached.find(x=>x.id==='custom-c').at,at('2024-02-29'));
});
test('next-milestone progress is bounded and advances exactly at boundary',()=>{
  const t=tracker({quitAt:now});
  near(calc.milestones(t,now+43200000).progress,0.5);
  const exact=calc.milestones(t,now+86400000);
  assert.equal(exact.reached[0].id,'day-1'); assert.equal(exact.next.id,'day-3'); near(exact.progress,0);
  near(calc.milestones(t,now-5000).progress,0);
});
test('attempt totals keep fractional clean days and previous best',()=>{
  const t=tracker({quitAt:at('2026-10-07')});
  const attempts=[{id:'a',trackerId:'t',startAt:at('2026-08-01'),endAt:at('2026-09-11'),note:'',trigger:''},
    {id:'b',trackerId:'t',startAt:t.quitAt,endAt:null,note:'',trigger:''}];
  const stats=calc.attemptStats(t,attempts,at('2026-10-07','18:00'));
  near(stats.longestDays,41); near(stats.totalCleanDays,41.25); assert.equal(stats.attemptCount,2);
  assert.equal(stats.bestMilestone.label,'1 month');
});
test('two partial attempts accumulate instead of disappearing',()=>{
  const attempts=[{id:'a',trackerId:'t',startAt:now-86400000,endAt:now-43200000},
    {id:'b',trackerId:'t',startAt:now,endAt:null}];
  near(calc.attemptStats(tracker(),attempts,now+43200000).totalCleanDays,1);
});
test('pledge streak is distinct, de-duplicates and allows today not yet pledged',()=>{
  const p=['2026-10-05','2026-10-06','2026-10-07','2026-10-07'].map(date=>({trackerId:'t',date}));
  assert.equal(calc.pledgeStreak('t',p,'2026-10-08'),3);
  assert.equal(calc.pledgeStreak('t',p,'2026-10-09'),0);
  assert.equal(calc.pledgeStreak('other',p,'2026-10-08'),0);
});
test('tip ranking prioritises matching type, trigger and time',()=>{
  const d=data(), t=tracker();
  const ranked=calc.rankTips(QUIT_TIPS,d,t,['in bed'],at('2026-10-08','23:00'));
  assert.equal(ranked[0].id,'tip-porn-0'); assert.equal(ranked[1].id,'tip-porn-7');
  assert.ok(ranked.every(x=>x.types.includes('porn') || x.types.includes('custom')));
  assert.deepEqual([5,12,17,22,2].map(h=>calc.timeBand(at('2026-10-08',`${String(h).padStart(2,'0')}:00`))),['morning','afternoon','evening','night','night']);
});
test('helped feedback, pin and hide personalise otherwise matching tips',()=>{
  const tips=['a','b','c'].map(id=>({id,text:id,types:['porn'],triggers:['stress'],times:['night']}));
  let d={...data(),tipRatings:[{urgeId:'u',tipId:'c',helped:true}],tipPreferences:{}};
  assert.equal(calc.rankTips(tips,d,tracker(),['stress'],at('2026-10-08','23:00'))[0].id,'c');
  d={...d,tipPreferences:{a:{pinned:true},b:{hidden:true}}};
  assert.deepEqual(calc.rankTips(tips,d,tracker(),['stress'],at('2026-10-08','23:00')).map(t=>t.id),['a','c']);
});
test('insights respect day boundary, week start, filter and zero-data states',()=>{
  const s={...DEFAULT_SETTINGS,dayEndsAt:240,weekStartsOn:1};
  const u=[{id:'u',trackerId:'t',at:at('2026-10-05','01:00'),triggers:['stress','stress'],resisted:true},
    {id:'v',trackerId:'t',at:at('2026-10-19','14:00'),triggers:['stress','boredom'],resisted:false},
    {id:'w',trackerId:'other',at:now,triggers:[],resisted:false}];
  const result=calc.urgeInsights(u,'t',s,[{urgeId:'u',tipId:'a',helped:true},{urgeId:'v',tipId:'a',helped:false},{urgeId:'w',tipId:'b',helped:true}]);
  assert.equal(result.total,2); assert.equal(result.resistedPercent,50); assert.equal(result.heatmap[0][1],1);
  assert.deepEqual(result.triggerCounts,[{label:'stress',count:2},{label:'boredom',count:1}]);
  assert.deepEqual(result.weekly.map(w=>w.count),[1,0,0,1]);
  assert.deepEqual(result.helpfulTips,[{tipId:'a',count:1}]);
  assert.equal(calc.urgeInsights([],null,s).resistedPercent,0);
});
test('creating/editing trackers is immutable and preserves attempt IDs',()=>{
  const d=freeze(data()), after=run(d,{kind:'tracker',id:'t',input:input({name:'New name',quitAt:at('2026-09-30')})});
  assert.equal(d.trackers[0].name,'Porn'); assert.equal(after.trackers[0].name,'New name');
  assert.equal(after.attempts[0].id,d.attempts[0].id);
});
test('order, per-tracker format and archive/restore are saved without losing history',()=>{
  let d=run(data(),{kind:'tracker',input:input({name:'Caffeine',type:'caffeine'}),id:'c'});
  const original=freeze(d);
  d=run(original,{kind:'order',ids:['c','t']});
  assert.equal(d.trackers.find(t=>t.id==='c').order,0);
  d=run(d,{kind:'format',trackerId:'c',format:'hours'});
  d=run(d,{kind:'archive',trackerId:'c',archived:true});
  assert.equal(d.attempts.length,2); assert.equal(d.trackers.find(t=>t.id==='c').format,'hours');
  d=run(d,{kind:'archive',trackerId:'c',archived:false}); assert.equal(d.trackers.find(t=>t.id==='c').archived,false);
  assert.throws(()=>run(d,{kind:'order',ids:['t','t']}));
});
test('reset closes exactly one attempt and keeps notes, trigger and previous best',()=>{
  const d=data(), end=at('2026-10-07'), after=run(d,{kind:'reset',trackerId:'t',at:end,note:'Rough night',trigger:'stress',id:'new'});
  assert.equal(d.attempts[0].endAt,null); assert.equal(after.attempts[0].endAt,end);
  assert.equal(after.attempts[0].note,'Rough night'); assert.equal(after.attempts[0].trigger,'stress');
  assert.equal(after.attempts[1].endAt,null); assert.equal(after.trackers[0].quitAt,end);
  assert.equal(calc.attemptStats(after.trackers[0],after.attempts,now).bestMilestone.label,'5 days');
  assert.throws(()=>run(after,{kind:'reset',trackerId:'t',at:at('2026-10-06'),note:'',trigger:'',id:'bad'}));
  assert.throws(()=>run(after,{kind:'tracker',id:'t',input:input({quitAt:at('2026-10-06')})}));
});
test('past custom milestones and best badge survive edits after resetting',()=>{
  const past=at('2026-01-01'), custom=[{id:'c',label:'My 280 days',amount:280,unit:'days'}];
  let d=run(emptyQuitData(),{kind:'tracker',id:'t',input:input({quitAt:past,customMilestones:custom})});
  d=run(d,{kind:'reset',trackerId:'t',at:now,note:'',trigger:'',id:'new'});
  d=run(d,{kind:'tracker',id:'t',input:input({quitAt:now,customMilestones:[]})});
  assert.deepEqual(d.attempts[0].customMilestones,custom);
  assert.deepEqual(d.attempts[1].customMilestones,[]);
  assert.equal(calc.attemptStats(d.trackers[0],d.attempts,now).bestMilestone.label,'My 280 days');
});
test('future quit/reset, invalid inputs, contacts and unrepresentable milestones reject',()=>{
  for(const over of [{quitAt:now+1},{spend:-1},{minutesPerDay:1441},{format:'bad'},{pledgeReminder:1440},
    {contacts:Array(4).fill({name:'A',phone:'1234'})},{contacts:[{name:'A',phone:'letters'}]},
    {customMilestones:[{id:'a',label:'x',unit:'years',amount:1e20}]}])
    assert.throws(()=>validateQuitTracker(input(over),now));
  assert.throws(()=>run(data(),{kind:'reset',trackerId:'t',at:now+1,note:'',trigger:'',id:'bad'}));
});
test('pledges and reviews upsert within effective current day',()=>{
  let d=data();
  d=run(d,{kind:'pledge',trackerId:'t',date:'2026-10-08'}); d=run(d,{kind:'pledge',trackerId:'t',date:'2026-10-08'});
  assert.equal(d.pledges.length,1);
  const review={trackerId:'t',date:'2026-10-08',how:'Okay',craving:0,mood:'Calm',triggers:[],note:'First'};
  d=run(d,{kind:'review',input:review,id:'r'});
  d=run(d,{kind:'review',input:{...review,craving:10,note:'Edited'},id:'r2'});
  assert.equal(d.reviews.length,1); assert.equal(d.reviews[0].note,'Edited');
  assert.throws(()=>run(d,{kind:'review',input:{...review,craving:11},id:'bad'}));
  assert.throws(()=>run(d,{kind:'pledge',trackerId:'t',date:'2026-10-09'}));
});
test('urges retain captured effective date and exact fifteen-minute timestamp',()=>{
  const time=at('2026-10-08','01:00'), settings={...DEFAULT_SETTINGS,dayEndsAt:240};
  let d=run(data(),{kind:'urge',id:'u',input:{trackerId:'t',intensity:10,triggers:['stress','stress',' my trigger '],resisted:false,note:'A note'}},time,settings);
  assert.equal(d.urges[0].date,'2026-10-07'); assert.equal(d.urges[0].followUpAt,time+900000);
  assert.deepEqual(d.urges[0].triggers,['stress','my trigger']);
  d=run(d,{kind:'answer',urgeId:'u',passed:false}); assert.equal(d.urges[0].followUp,'not-yet');
  d=run(d,{kind:'answer',urgeId:'u',passed:true}); assert.equal(d.urges[0].followUp,'passed');
  assert.throws(()=>run(d,{kind:'urge',id:'bad',input:{trackerId:'t',intensity:0,triggers:[],resisted:true,note:''}}));
});
test('one feedback vote per urge/tip can change without inflating rankings',()=>{
  let d=run(data(),{kind:'urge',id:'u',input:{trackerId:'t',intensity:5,triggers:[],resisted:true,note:''}});
  d=run(d,{kind:'rating',urgeId:'u',tipId:QUIT_TIPS[0].id,helped:true});
  d=run(d,{kind:'rating',urgeId:'u',tipId:QUIT_TIPS[0].id,helped:false});
  assert.equal(d.tipRatings.length,1); assert.equal(d.tipRatings[0].helped,false);
});
test('custom tip, pin and hide preferences survive independently',()=>{
  let d=run(data(),{kind:'tip',id:'my-tip',input:{text:' My useful tip ',types:['porn'],triggers:['stress'],times:['night']}});
  d=run(d,{kind:'tipPreference',tipId:'my-tip',preference:{pinned:true}});
  d=run(d,{kind:'tipPreference',tipId:'my-tip',preference:{hidden:true}});
  assert.deepEqual(d.tipPreferences['my-tip'],{pinned:true,hidden:true}); assert.equal(d.customTips[0].text,'My useful tip');
});
test('daily quote stays stable for its date, respects hidden and starts fresh next day',()=>{
  let d=rotateQuote(data(),'daily','2026-10-08'), id=d.dailyQuote.id;
  assert.equal(rotateQuote(d,'daily','2026-10-08'),d);
  d=run(d,{kind:'quotePreference',quoteId:id,preference:{hidden:true}}); assert.equal(d.dailyQuote,null);
  d=rotateQuote(d,'daily','2026-10-08'); assert.notEqual(d.dailyQuote.id,id);
  d=rotateQuote(d,'daily','2026-10-09'); assert.equal(d.dailyQuote.date,'2026-10-09');
});
test('full quote pool does not repeat until all 100 have been shown',()=>{
  let d=data(), ids=[];
  for(let i=0;i<100;i++) { d=rotateQuote(d,'milestone','2026-10-08'); ids.push(d.celebrationQuoteId); }
  assert.equal(new Set(ids).size,100);
  d=rotateQuote(d,'milestone','2026-10-08'); assert.ok(ids.includes(d.celebrationQuoteId));
});
test('SOS rotates the craving pool only and does not clear full-pool history',()=>{
  let d=data(), ids=[];
  for(let i=0;i<20;i++) { d=rotateQuote(d,'sos','2026-10-08'); ids.push(d.sosQuoteId); }
  assert.equal(new Set(ids).size,20);
  assert.ok(ids.every(id=>QUIT_QUOTES.find(q=>q.id===id).themes.includes('craving')));
  const fullSeen=[...d.quoteSeen];
  d=rotateQuote(d,'sos','2026-10-08'); assert.deepEqual(d.quoteSeen,fullSeen);
  d=rotateQuote(d,'daily','2026-10-08'); assert.ok(!fullSeen.includes(d.dailyQuote.id));
});
test('custom quote author/source, favorites, hidden entire pool and off switch',()=>{
  let d=run(data(),{kind:'quote',id:'mine',input:{text:'My quote',author:'Me',source:'Notebook',themes:['craving']}});
  d=run(d,{kind:'quotePreference',quoteId:'mine',preference:{favorite:true}});
  d=rotateQuote(d,'daily','2026-10-08'); assert.equal(d.dailyQuote.id,'mine');
  assert.equal(d.customQuotes[0].source,'Notebook');
  assert.equal(run(d,{kind:'rotateQuote',surface:'daily'},now,{...DEFAULT_SETTINGS,quotesEnabled:false}),d);
  d={...d,quotePreferences:Object.fromEntries([...QUIT_QUOTES,...d.customQuotes].map(q=>[q.id,{hidden:true}]))};
  assert.equal(rotateQuote(d,'sos','2026-10-08').sosQuoteId,null);
});
test('milestone acknowledgment is attempt-specific and only that milestone is acknowledged',()=>{
  let d=data();
  d=run(d,{kind:'celebrate',trackerId:'t',milestoneId:'day-1'});
  assert.equal(d.celebrated.length,1);
  assert.equal(d.celebrated[0],calc.celebrationKey('t',d.attempts,'day-1'));
  assert.equal(run(d,{kind:'celebrate',trackerId:'t',milestoneId:'day-1'}),d);
  assert.throws(()=>run(d,{kind:'celebrate',trackerId:'t',milestoneId:'year-1'}));
  d=run(d,{kind:'reset',trackerId:'t',at:now,note:'',trigger:'',id:'new'});
  assert.ok(!d.celebrated.includes(calc.celebrationKey('t',d.attempts,'day-1')));
});
test('SOS timestamp survives resume, explicit restart changes it and archive closes it',()=>{
  let d=run(data(),{kind:'sos',trackerId:'t'});
  const start=d.sos.startedAt;
  d=run(d,{kind:'sos',trackerId:'t'},now+300000); assert.equal(d.sos.startedAt,start);
  d=run(d,{kind:'sos',trackerId:'t',restart:true},now+300000); assert.equal(d.sos.startedAt,now+300000);
  d=run(d,{kind:'archive',trackerId:'t',archived:true}); assert.equal(d.sos,null);
  assert.throws(()=>run(d,{kind:'sos',trackerId:'t'}));
});
test('SOS ride-out countdown uses timestamps, survives background and is bounded',()=>{
  assert.equal(calc.rideRemaining(now,now),600000);
  assert.equal(calc.rideRemaining(now,now+180000),420000);
  assert.equal(calc.rideRemaining(now,now+600000),0);
  assert.equal(calc.rideRemaining(now,now+3600000),0);
  assert.equal(calc.rideRemaining(now,now-5000),600000);
});
test('guided breathing has aligned four-second inhale and six-second exhale cycles',()=>{
  assert.equal(calc.breathingPhase(now,now),'inhale');
  assert.equal(calc.breathingPhase(now,now+3999),'inhale');
  assert.equal(calc.breathingPhase(now,now+4000),'exhale');
  assert.equal(calc.breathingPhase(now,now+9999),'exhale');
  assert.equal(calc.breathingPhase(now,now+10000),'inhale');
});
test('retired pledge/review notifications are suppressed even for legacy enabled trackers',()=>{
  const settings={...DEFAULT_SETTINGS,notifications:true,dayEndsAt:240};
  let d=data(); d.trackers[0]={...d.trackers[0],pledgeReminder:60,reviewReminder:120};
  d.pledges=[{trackerId:'t',date:'2026-10-07'}]; d.reviews=[{trackerId:'t',date:'2026-10-07'}];
  const notices=planQuitNotifications(app(d,settings),at('2026-10-08','00:00'));
  assert.ok(!notices.some(n=>['pledge','review'].includes(n.kind)&&n.at<at('2026-10-09','00:00')));
  assert.ok(!notices.some(n=>['pledge','review'].includes(n.kind)));
});
test('calendar-date milestones are absolute local dates and legacy durations stay unchanged',()=>{
  const t=tracker({customMilestones:[
    {id:'fixed',label:'Birthday',amount:1,unit:'days',targetDate:'2026-10-12'},
    {id:'relative',label:'Two months',amount:2,unit:'months'}
  ]});
  const list=calc.milestones(t,now).all;
  assert.equal(list.find(m=>m.id==='custom-fixed').at,at('2026-10-12','00:00'));
  assert.equal(list.find(m=>m.id==='custom-relative').at,calc.calendarAt(t.quitAt,2,'months'));
  const reset={...t,quitAt:at('2026-10-13','00:00')};
  assert.ok(!calc.milestones(reset,reset.quitAt).all.some(m=>m.id==='custom-fixed'));
});
test('invalid selected milestone dates are rejected without modifying tracker records',()=>{
  for(const targetDate of ['2026-02-30','','not a date']){
    assert.throws(()=>run(data(),{kind:'tracker',id:'t',input:input({customMilestones:[{id:'x',label:'Date',amount:1,unit:'days',targetDate}]})}));
  }
});
test('follow-up notification occurs exactly after 15 minutes and is removed when answered',()=>{
  let d=run(data(),{kind:'urge',id:'u',input:{trackerId:'t',intensity:5,triggers:[],resisted:true,note:''}});
  let notices=planQuitNotifications(app(d),now);
  assert.equal(notices.find(n=>n.kind==='urge').at,now+900000);
  assert.equal(notices.find(n=>n.kind==='urge').urgeId,'u');
  d=run(d,{kind:'answer',urgeId:'u',passed:true});
  assert.ok(!planQuitNotifications(app(d),now).some(n=>n.kind==='urge'));
});
test('master switch, archived trackers and overdue urges do not schedule stale notifications',()=>{
  let d=run(data(),{kind:'urge',id:'u',input:{trackerId:'t',intensity:5,triggers:[],resisted:true,note:''}});
  assert.equal(planQuitNotifications(app(d,{...DEFAULT_SETTINGS,notifications:false}),now).length,0);
  assert.ok(!planQuitNotifications(app(d),now+900001).some(n=>n.kind==='urge'));
  d=run(d,{kind:'archive',trackerId:'t',archived:true});
  assert.equal(planQuitNotifications(app(d),now).length,0); assert.equal(d.urges.length,1);
});
test('shared notification capacity reserves urge follow-up and SOS before repeating reminders',()=>{
  let d=run(data(),{kind:'urge',id:'u',input:{trackerId:'t',intensity:5,triggers:[],resisted:true,note:''}});
  d=run(d,{kind:'sos',trackerId:'t'});
  const limited=planAllReminders(app(d),now,2);
  assert.equal(limited.length,2); assert.deepEqual(limited.map(n=>n.kind),['sos','urge']);
  assert.equal(planAllReminders(app(d),now,0).length,0);
  assert.ok(planAllReminders(app(d),now,64).length<=64);
});
test('milestone notifications include every anniversary and correct thousand-day time',()=>{
  const start=at('2025-10-09');
  const d=data(); d.trackers[0]={...d.trackers[0],quitAt:start};
  const notices=planQuitNotifications(app(d),now);
  assert.ok(notices.some(n=>n.kind==='milestone'&&n.at===at('2026-10-09')&&n.title.includes('1 year')));
});
