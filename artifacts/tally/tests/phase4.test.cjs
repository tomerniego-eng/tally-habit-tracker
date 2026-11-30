const {test}=require('node:test');
const assert=require('node:assert/strict');
const {join}=require('node:path');
const b=process.env.TALLY_TEST_BUILD;
const {DEFAULT_SETTINGS:S}=require(join(b,'types.js'));
const {getProgress,getStats,dailyCompletion,completionLevel,validateHabit}=require(join(b,'calculations.js'));
const {prepareAmount}=require(join(b,'mutations.js'));
const {habitDays,completionRates,bucketTotals,measurementSeries,overallDays,overallReport,moodComparisons,trendChartSeries,completionHeatmapLevel,quitReportDays}=require(join(b,'report.js'));
const {journalTimeline,filterJournal,journalMutation,emptyJournalData}=require(join(b,'journal.js'));
const {emptyQuitData}=require(join(b,'quitTypes.js'));
const h=(patch={})=>({id:'h',name:'Walking',icon:'🌱',color:'#2E6B65',type:'build',target:3,unit:'km',period:'daily',days:[0,1,2,3,4,5,6],increment:1,timeOfDay:'Anytime',startDate:'2024-01-01',why:'',archived:false,inactivePeriods:[],order:0,sample:false,...patch});
const l=(date,amount,patch={})=>({id:`${date}-${amount}`,habitId:'h',date,amount,note:'',skipped:false,createdAt:1,...patch});
const mood=(date,n,patch={})=>({id:date,date,mood:n,tags:[],note:'',photo:null,createdAt:1,updatedAt:1,...patch});
const data=(patch={})=>({habits:[h()],logs:[],settings:S,quit:emptyQuitData(),journal:emptyJournalData(),...patch});
const quitAt=(date,hour=20,minute=0)=>{const [y,m,d]=date.split('-').map(Number);return new Date(y,m-1,d,hour,minute).getTime();};
const qt=(patch={})=>({id:'q',name:'No caffeine',icon:'☕',color:'#2E6B65',type:'caffeine',quitAt:quitAt('2024-01-01',12),format:null,archived:false,order:0,spend:0,spendPeriod:'day',minutesPerDay:0,reasons:'',photos:[],contacts:[],pledgeEnabled:false,reviewEnabled:false,pledgeReminder:null,reviewReminder:null,customMilestones:[],...patch});
const qa=(patch={})=>({id:'qa',trackerId:'q',startAt:quitAt('2024-01-01',12),endAt:null,note:'',trigger:'',...patch});
const qc=(date,patch={})=>({trackerId:'q',attemptId:'qa',date,refrained:true,confirmedAt:quitAt('2024-01-03',21),note:'',...patch});
const qd=(patch={})=>({...emptyQuitData(),trackers:[qt()],attempts:[qa()],...patch});

test('Overall calendar combines goal days with explicit quit confirmations, not elapsed quit time',()=>{
  const quit=qd({checkIns:[qc('2024-01-01')]});
  const saved=JSON.stringify(quit);
  const days=overallDays([h()],['2024-01-01','2024-01-02'].map(d=>l(d,3)),'2024-01-01','2024-01-04','2024-01-03',S,quit,quitAt('2024-01-03',21));
  assert.deepEqual(days.map(d=>[d.completed,d.total,d.value]),[[2,2,100],[1,2,50],[0,2,0],[0,0,null]]);
  assert.equal(JSON.stringify(quit),saved);
});
test('Today selected-day totals and monthly calendar use the same combined quit consistency',()=>{
  const quit=qd({checkIns:[qc('2024-01-01'),qc('2024-01-02',{refrained:false,note:'Undo preserved this note'})]});
  const logs=[l('2024-01-02',3)];
  const now=quitAt('2024-01-03',21);
  const month=overallDays([h()],logs,'2024-01-01','2024-01-31','2024-01-03',S,quit,now);
  for(const day of month){
    const selected=overallDays([h()],logs,day.date,day.date,'2024-01-03',S,quit,now)[0];
    assert.deepEqual(selected,day);
  }
  assert.deepEqual(month.slice(0,3).map(d=>[d.completed,d.total,d.value]),[[1,2,50],[1,2,50],[0,2,0]]);
  const onlyQuit=overallDays([],[],'2024-01-01','2024-01-01','2024-01-03',S,quit,now)[0];
  assert.deepEqual([onlyQuit.completed,onlyQuit.total,onlyQuit.value],[1,1,100]);
});
test('Quit-only reports work and measures do not inflate their denominator',()=>{
  const quit=qd({trackers:[qt(),qt({id:'q2'})],attempts:[qa(),qa({id:'qa2',trackerId:'q2'})],
    checkIns:[qc('2024-01-02'),qc('2024-01-02',{trackerId:'q2',attemptId:'qa2',refrained:false,note:'A note is not confirmation'})]});
  const day=overallDays([h({type:'measure',target:0})],[],'2024-01-02','2024-01-02','2024-01-03',S,quit,quitAt('2024-01-03',21))[0];
  assert.deepEqual([day.completed,day.total,day.value],[1,2,50]);
  assert.equal(overallReport([],[],'2024-01-03',S,30,quit,quitAt('2024-01-03',21)).ranking.length,2);
});
test('Undo and note-only records remove quit completion without changing attempts or counters',()=>{
  const quit=qd({checkIns:[qc('2024-01-02',{refrained:false,note:'Keep this note'})]});
  const day=quitReportDays(quit.trackers[0],quit,'2024-01-02','2024-01-02','2024-01-03',S,quitAt('2024-01-03',21))[0];
  assert.equal(day.completed,false);assert.equal(day.eligible,true);assert.equal(day.status,'unlogged');
  assert.equal(quit.checkIns[0].note,'Keep this note');assert.equal(quit.attempts[0].endAt,null);
  assert.equal(quit.trackers[0].quitAt,quitAt('2024-01-01',12));
});
test('Today quit checks do not count against completion before the unlock time',()=>{
  const quit=qd(),logs=[l('2024-01-03',3)];
  const before=overallDays([h()],logs,'2024-01-03','2024-01-03','2024-01-03',S,quit,quitAt('2024-01-03',19,59))[0];
  const after=overallDays([h()],logs,'2024-01-03','2024-01-03','2024-01-03',S,quit,quitAt('2024-01-03',20))[0];
  assert.deepEqual([before.completed,before.total,before.value],[1,1,100]);
  assert.deepEqual([after.completed,after.total,after.value],[1,2,50]);
  const confirmed=qd({checkIns:[qc('2024-01-03')]});
  const laterCutoff={...S,quitCheckInTime:22*60};
  const day=quitReportDays(confirmed.trackers[0],confirmed,'2024-01-03','2024-01-03','2024-01-03',laterCutoff,quitAt('2024-01-03',21))[0];
  assert.equal(day.completed,true);assert.equal(day.eligible,true);
});
test('Quit weekday and ranking rates count backdated checks and leave unconfirmed Today unscored',()=>{
  const quit=qd({checkIns:[qc('2024-01-01')]});
  const rep=overallReport([h()],[l('2024-01-01',3)],'2024-01-03',S,30,quit,quitAt('2024-01-03',21));
  const monday=rep.weekdays.find(w=>w.weekday===1);
  assert.deepEqual([monday.completed,monday.total,monday.rate],[2,2,1]);
  const tuesday=rep.weekdays.find(w=>w.weekday===2);
  assert.deepEqual([tuesday.completed,tuesday.total,tuesday.rate],[0,2,0]);
  const rank=rep.ranking.find(r=>r.kind==='quit');
  assert.deepEqual([rank.habitId,rank.rate,rank.eligiblePeriods],['q',0.5,2]);
  const confirmed=overallReport([],[],'2024-01-03',S,30,qd({checkIns:[qc('2024-01-01'),qc('2024-01-03')]}),quitAt('2024-01-03',21));
  assert.equal(confirmed.ranking[0].rate,2/3);
  const trend=rep.trend.at(-1);
  assert.ok(Math.abs(trend.value-100/3)<1e-9);
});
test('Quit attempt gaps and pre-start dates are excluded, while old confirmations survive resets',()=>{
  const quit=qd({trackers:[qt({quitAt:quitAt('2024-01-03',12)})],
    attempts:[qa({endAt:quitAt('2024-01-01',23)}),qa({id:'new',startAt:quitAt('2024-01-03',12)})],
    checkIns:[qc('2024-01-01'),qc('2024-01-03',{attemptId:'qa'})]});
  const days=quitReportDays(quit.trackers[0],quit,'2023-12-31','2024-01-04','2024-01-03',S,quitAt('2024-01-03',21));
  assert.deepEqual(days.map(d=>[d.status,d.completed]),[['unscheduled',false],['complete',true],['unscheduled',false],['unlogged',false],['unscheduled',false]]);
});
test('Quit records are scored once per tracker/day and latest undo wins',()=>{
  const quit=qd({checkIns:[qc('2024-01-02',{confirmedAt:1}),qc('2024-01-02',{confirmedAt:2,refrained:false})]});
  const day=overallDays([],[],'2024-01-02','2024-01-02','2024-01-03',S,quit,quitAt('2024-01-03',21))[0];
  assert.deepEqual([day.completed,day.total,day.value],[0,1,0]);
});
test('Archived quit history retains saved checks without inventing absent-day failures',()=>{
  const quit=qd({trackers:[qt({archived:true})],checkIns:[qc('2024-01-01'),qc('2024-01-02',{refrained:false,note:'An undone check'})]});
  const days=overallDays([],[],'2024-01-01','2024-01-03','2024-01-03',S,quit,quitAt('2024-01-03',21));
  assert.deepEqual(days.map(d=>[d.completed,d.total,d.value]),[[1,1,100],[0,1,0],[0,0,null]]);
  assert.equal(overallReport([],[],'2024-01-03',S,30,quit,quitAt('2024-01-03',21)).ranking[0].rate,0.5);
});
test('Quit reporting respects overnight Tally days and configured confirmation time',()=>{
  const settings={...S,dayEndsAt:180,quitCheckInTime:60};
  const quit=qd({trackers:[qt({quitAt:quitAt('2024-01-01',0,30)})],attempts:[qa({startAt:quitAt('2024-01-01',0,30)})]});
  const before=overallDays([],[],'2024-01-01','2024-01-01','2024-01-01',settings,quit,quitAt('2024-01-02',0,59))[0];
  const after=overallDays([],[],'2024-01-01','2024-01-01','2024-01-01',settings,quit,quitAt('2024-01-02',1))[0];
  assert.equal(before.total,0);assert.equal(after.total,1);
  const first=quitReportDays(quit.trackers[0],quit,'2023-12-31','2023-12-31','2024-01-01',settings,quitAt('2024-01-02',1))[0];
  assert.equal(first.eligible,true);
});

test('Every day calendar preserves partial percentages instead of showing all positive rates as all done',()=>{
  assert.deepEqual([null,0,1,25,50,75,99,100].map(completionHeatmapLevel),[null,0,0.01,0.25,0.5,0.75,0.99,1]);
  const habits=[h(),h({id:'second'})];
  const logs=[l('2024-01-01',3),l('2024-01-02',3),l('2024-01-02',3,{habitId:'second'})];
  const days=overallDays(habits,logs,'2024-01-01','2024-01-04','2024-01-03',S);
  assert.deepEqual(days.map(d=>[d.completed,d.total,d.value]),[[1,2,50],[2,2,100],[0,2,0],[0,0,null]]);
  assert.deepEqual(days.map(d=>completionHeatmapLevel(d.value)),[0.5,1,0,null]);
  const alpha=value=>Math.round(70+185*completionHeatmapLevel(value));
  assert.ok(alpha(25)<alpha(50));
  assert.ok(alpha(50)<alpha(75));
  assert.ok(alpha(75)<alpha(100));
});

test('Report trend chart preserves percentage units and gaps without double scaling',()=>{
  const points=[{date:'2024-01-01',value:0},{date:'2024-01-02',value:50},{date:'2024-01-03',value:100},{date:'2024-01-04',value:null}];
  const plotted=trendChartSeries(points);
  assert.deepEqual(plotted.map(p=>p.value),[0,50,100,null]);
  assert.ok(plotted.every(p=>p.average===null));
  assert.equal(points[1].value,50);
  const rep=overallReport([h(),h({id:'second'})],[l('2024-01-01',3)],'2024-01-01',S);
  const last=trendChartSeries(rep.trend).at(-1);
  assert.equal(last.value,50);
  assert.ok(trendChartSeries(rep.trend).every(p=>p.value===null || (p.value>=0 && p.value<=100)));
});

test('First visible trend point includes preceding six calendar days of available history',()=>{
  const goal=h({startDate:'2023-12-20'});
  const logs=['2023-12-26','2023-12-27','2023-12-28','2023-12-29','2023-12-30','2023-12-31'].map(d=>l(d,3));
  const trend=overallReport([goal],logs,'2024-01-30',S,30).trend;
  assert.equal(trend.length,30);
  assert.equal(trend[0].date,'2024-01-01');
  assert.ok(Math.abs(trend[0].value-600/7)<1e-9);
  assert.equal(trend.at(-1).value,0);
});

test('Measure accepts goal-free habits; prevents non-daily goal periods',()=>{
  validateHabit(h({type:'measure',target:0}));
  assert.throws(()=>validateHabit(h({type:'measure',period:'weekly',target:0})),/daily readings/);
  assert.throws(()=>validateHabit(h({type:'bad'})),/Choose build/);
});
test('Measure signed and zero readings are not clamped or used as tap increments',()=>{
  const m=h({type:'measure',target:0});
  assert.equal(prepareAmount(m,[],'2024-01-01',-12).amount,-12);
  assert.equal(prepareAmount(m,[],'2024-01-01',0,true).amount,0);
  assert.equal(prepareAmount(m,[],'2024-01-01',9,true).habit.increment,1);
  assert.throws(()=>prepareAmount(m,[],'2024-01-01',Infinity));
});
test('Latest measurement is not a sum; zero readings and zero notes remain different',()=>{
  const m=h({type:'measure',target:0});
  const logs=[l('2024-01-01',80,{createdAt:1,reading:true}),l('2024-01-01',79,{createdAt:2,reading:true}),l('2024-01-01',0,{createdAt:3,reading:false,note:'Just a note'})];
  assert.equal(getProgress(m,logs,'2024-01-01','2024-01-02',S).total,79);
  logs.push(l('2024-01-01',0,{createdAt:4,reading:true}));
  assert.equal(getProgress(m,logs,'2024-01-01','2024-01-02',S).total,0);
  assert.equal(measurementSeries(m,logs,'2024-01-01','2024-01-02')[0].value,0);
  assert.equal(measurementSeries(m,logs,'2024-01-01','2024-01-02')[1].value,null);
});
test('Measure excluded from all completion, streak and consistency denominators',()=>{
  const m=h({id:'m',type:'measure',target:0});
  const logs=[l('2024-01-01',3),l('2024-01-01',80,{habitId:'m',reading:true})];
  assert.deepEqual(dailyCompletion([h(),m],logs,'2024-01-01','2024-01-02',S),{completed:1,total:1,percent:100});
  assert.equal(completionLevel([m],logs,'2024-01-01','2024-01-02',S),'none');
  assert.equal(getStats(m,logs,'2024-01-02',S).currentStreak,0);
  assert.equal(completionRates(m,logs,'2024-01-02',S)[0].rate,null);
  assert.equal(overallReport([h(),m],logs,'2024-01-02',S).ranking.length,1);
});
test('Seven calendar-day average excludes missing days and days outside the window',()=>{
  const logs=[l('2024-01-01',100,{reading:true}),l('2024-01-07',-2,{reading:true}),l('2024-01-08',0,{reading:true})];
  const series=measurementSeries(h({type:'measure'}),logs,'2024-01-07','2024-01-14');
  assert.equal(series[0].average,49);
  assert.equal(series[1].average,-1);
  assert.equal(series.at(-1).average,0);
  assert.equal(measurementSeries(h({type:'measure'}),logs,'2024-01-15','2024-01-15')[0].average,null);
});
test('Leap days and Australian DST calendar days keep exact point count',()=>{
  assert.equal(habitDays(h(),[],'2024-02-01','2024-02-29','2024-03-01',S).length,29);
  const dates=measurementSeries(h({type:'measure'}),[],'2024-10-04','2024-10-08').map(p=>p.date);
  assert.deepEqual(dates,['2024-10-04','2024-10-05','2024-10-06','2024-10-07','2024-10-08']);
});
test('Weekly completion shades entire period without moving amounts onto previous dates',()=>{
  const weekly=h({period:'weekly',startDate:'2024-01-04'});
  const days=habitDays(weekly,[l('2024-01-05',3)],'2024-01-01','2024-01-07','2024-01-07',S);
  assert.equal(days[0].status,'unscheduled');
  assert.equal(days[3].completed,true); assert.equal(days[3].value,0);
  assert.equal(days[4].value,3); assert.equal(days[3].ratio,1);
  assert.equal(completionRates(weekly,[l('2024-01-05',3)],'2024-01-07',S)[0].eligiblePeriods,1);
});
test('Unfinished limits are pending, not completed or consistency failures',()=>{
  const limit=h({type:'limit',period:'weekly',target:5});
  const days=habitDays(limit,[],'2024-01-01','2024-01-04','2024-01-04',S);
  assert.equal(days[0].status,'pending'); assert.equal(days[0].eligible,false); assert.equal(days[0].ratio,null);
  assert.equal(completionRates(limit,[],'2024-01-04',S)[0].rate,null);
  assert.ok(overallReport([limit],[],'2024-01-04',S).weekdays.every(d=>d.rate===null));
  assert.equal(habitDays(limit,[],'2024-01-01','2024-01-01','2024-01-08',S)[0].completed,true);
});
test('Whole partly inactive or skipped weeks are neutral across all report days',()=>{
  const weekly=h({period:'weekly',inactivePeriods:[{start:'2024-01-03',end:'2024-01-05',reason:'archive'}]});
  assert.equal(habitDays(weekly,[l('2024-01-02',10)],'2024-01-01','2024-01-01','2024-01-08',S)[0].status,'inactive');
  assert.equal(completionRates(weekly,[l('2024-01-02',10)],'2024-01-08',S)[0].rate,null);
  const skipped=[l('2024-01-03',0,{skipped:true})];
  assert.equal(habitDays(h({period:'weekly'}),skipped,'2024-01-01','2024-01-01','2024-01-08',S)[0].status,'skipped');
});
test('Daily success remains day-specific; future cells carry no status credit',()=>{
  const days=habitDays(h(),[l('2024-01-02',3)],'2024-01-01','2024-01-04','2024-01-03',S);
  assert.equal(days[0].status,'missed'); assert.equal(days[1].completed,true);
  assert.equal(days[2].status,'pending'); assert.equal(days[3].status,'unscheduled');
});
test('Completion rates count eligible goal periods once, neutral dates excluded',()=>{
  const habit=h({startDate:'2024-01-01',days:[1,2,3,4,5]});
  const rate=completionRates(habit,[l('2024-01-01',3),l('2024-01-03',0,{skipped:true})],'2024-01-08',S)[0];
  assert.equal(rate.eligiblePeriods,3); assert.equal(rate.successes,0); assert.equal(rate.rate,0);
});
test('Bar totals use selected week start, original dates and fractional corrections',()=>{
  const logs=[l('2024-01-06',2.2),l('2024-01-06',-.2),l('2024-01-07',3),l('2024-01-08',4)];
  assert.deepEqual(bucketTotals(h(),logs,'2024-01-06','2024-01-08','weekly',S),[{date:'2024-01-01',value:5},{date:'2024-01-08',value:4}]);
  assert.deepEqual(bucketTotals(h(),logs,'2024-01-06','2024-01-08','weekly',{...S,weekStartsOn:0}),[{date:'2023-12-31',value:2},{date:'2024-01-07',value:7}]);
});
test('Measure weekly aggregate is mean of daily latest readings, not total body weights',()=>{
  const logs=[l('2024-01-01',80,{reading:true}),l('2024-01-01',79,{createdAt:2,reading:true}),l('2024-01-02',81,{reading:true})];
  assert.equal(bucketTotals(h({type:'measure'}),logs,'2024-01-01','2024-01-07','weekly',S)[0].value,80);
});
test('Overall heatmap empty denominator is null, trend does not invent zero days',()=>{
  assert.equal(overallDays([],[],'2024-01-01','2024-01-01','2024-01-02',S)[0].value,null);
  const r=overallReport([h({startDate:'2024-01-02'})],[l('2024-01-02',3)],'2024-01-02',S,7);
  assert.equal(r.trend.at(-1).value,100); assert.equal(r.trend[0].value,null);
});
test('Mood creation trims tags and supports multiple independent entries per day',()=>{
  const saved=journalMutation(emptyJournalData(),{kind:'save',id:'m',input:{date:'2024-01-01',mood:4,tags:[' sleep ','sleep',' '],note:' Note ',photo:'file:///photo.jpg'}},'2024-01-02',12);
  assert.deepEqual(saved.entries[0].tags,['sleep']); assert.equal(saved.entries[0].note,'Note');
  assert.equal(saved.entries[0].photo,'file:///photo.jpg');
  const second=journalMutation(saved,{kind:'save',id:'m2',input:{...saved.entries[0],mood:'mixed',note:'A mixed afternoon'}},'2024-01-02',13);
  assert.equal(second.entries.length,2);
  assert.deepEqual(second.entries[0],saved.entries[0]);
  assert.equal(second.entries[1].mood,'mixed');
  assert.throws(()=>journalMutation(saved,{kind:'save',id:'m',input:{...saved.entries[0],date:'2024-01-03'}},'2024-01-02',13),/previous/);
  assert.throws(()=>journalMutation(saved,{kind:'save',id:'m',input:{...saved.entries[0],mood:6}},'2024-01-02',13),/Choose a mood/);
});
test('Mixed and multiple mood entries summarize without inventing neutral scores or weighting busy days more',()=>{
  const {dailyMoodSummaries}=require(join(b,'journal.js'));
  const entries=[mood('2024-01-01',5,{id:'morning'}),mood('2024-01-01',1,{id:'evening'}),mood('2024-01-01','mixed',{id:'mix'}),
    mood('2024-01-02',5,{id:'next'}),mood('2024-01-03','mixed',{id:'mixed-only'})];
  assert.deepEqual(dailyMoodSummaries(entries),[
    {date:'2024-01-01',mood:3,mixed:true,count:3},{date:'2024-01-02',mood:5,mixed:false,count:1},
    {date:'2024-01-03',mood:null,mixed:true,count:1}]);
  const data={habits:[h()],logs:[l('2024-01-01',3),l('2024-01-02',3)],settings:S,journal:{entries,bookmarks:[],promptsEnabled:false}};
  const row=moodComparisons(data,'2024-01-04')[0];
  assert.equal(row.completedDays,2);
  assert.equal(row.completedAverage,4);
  assert.equal(row.otherDays,0);
  assert.equal(entries[2].mood,'mixed');
});
test('Mood edits retain identity/bookmarks and created time; deletion clears only own bookmark',()=>{
  const before={entries:[mood('2024-01-01',3,{id:'m'})],bookmarks:['mood:m','habit:l'],promptsEnabled:false};
  const after=journalMutation(before,{kind:'save',id:'m',input:{...before.entries[0],mood:5}},'2024-01-02',10);
  assert.equal(after.entries[0].createdAt,1); assert.equal(after.entries[0].updatedAt,10);
  assert.deepEqual(after.bookmarks,before.bookmarks);
  const deleted=journalMutation(after,{kind:'delete',id:'m'},'2024-01-02',11);
  assert.deepEqual(deleted.entries,[]); assert.deepEqual(deleted.bookmarks,['habit:l']);
  assert.throws(()=>journalMutation(before,{kind:'save',id:'m',input:{...before.entries[0],date:'2024-01-02'}},'2024-01-02',10),/not been moved/);
  assert.equal(before.entries[0].date,'2024-01-01');
});
test('Journal gathers habit and quit notes by reported day, not entry timestamp; undone notes remain',()=>{
  const d=data({logs:[l('2024-01-01',0,{id:'l',note:'old habit note',createdAt:999})],
    journal:{entries:[mood('2024-01-03',3)],bookmarks:['habit:l'],promptsEnabled:false},
    quit:{...emptyQuitData(),trackers:[{id:'q',name:'Social media'}],checkIns:[{trackerId:'q',attemptId:'a',date:'2024-01-02',refrained:false,confirmedAt:9999,note:'Quit note'}]}});
  const timeline=journalTimeline(d);
  assert.deepEqual(timeline.map(e=>e.date),['2024-01-03','2024-01-02','2024-01-01']);
  assert.equal(timeline[1].kind,'quit'); assert.equal(timeline[1].note,'Quit note');
  assert.equal(timeline[2].bookmarked,true);
});
test('Journal search/source/tag/bookmark filters combine without mutating entries',()=>{
  const d=data({journal:{entries:[mood('2024-01-01',3,{note:'CALM day',tags:['Sleep']})],bookmarks:[],promptsEnabled:false},
    logs:[l('2024-01-01',1,{id:'l',note:'Calm walk'})]});
  const items=journalTimeline(d);
  assert.equal(filterJournal(items,{query:'calm'}).length,2);
  assert.equal(filterJournal(items,{query:'calm',tag:'Sleep'}).length,1);
  assert.equal(filterJournal(items,{sourceId:'h'}).length,1);
  assert.equal(filterJournal(items,{bookmarkedOnly:true}).length,0);
  assert.equal(items.length,2);
});
test('Prompts are opt-in; bookmark toggles stable source keys',()=>{
  let j=emptyJournalData(); assert.equal(j.promptsEnabled,false);
  j=journalMutation(j,{kind:'prompts',enabled:true},'2024-01-01',1);
  j=journalMutation(j,{kind:'bookmark',key:'quit:q:d:a'},'2024-01-01',2);
  assert.equal(j.promptsEnabled,true); assert.deepEqual(j.bookmarks,['quit:q:d:a']);
  assert.deepEqual(journalMutation(j,{kind:'bookmark',key:'quit:q:d:a'},'2024-01-01',3).bookmarks,[]);
});
test('Mood associations compare only matched scored days; no data, missing moods, pending and measures excluded',()=>{
  const d=data({habits:[h(),h({id:'m',type:'measure',target:0})],logs:[l('2024-01-01',3)],
    journal:{entries:[mood('2024-01-01',5),mood('2024-01-02',2),mood('2024-01-03',4)],bookmarks:[],promptsEnabled:false}});
  const r=moodComparisons(d,'2024-01-03');
  assert.equal(r.length,1); assert.equal(r[0].completedAverage,5); assert.equal(r[0].otherAverage,2);
  assert.equal(r[0].completedDays,1); assert.equal(r[0].otherDays,1);
  assert.equal(moodComparisons(data(),'2024-01-03')[0].completedAverage,null);
});
