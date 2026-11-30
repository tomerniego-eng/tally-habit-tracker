const test = require('node:test');
const assert = require('node:assert/strict');
const { join } = require('node:path');
const load = name => require(join(process.env.TALLY_TEST_BUILD, name + '.js'));
const { DEFAULT_SETTINGS } = load('types');
const c = load('calculations');
const { addVacation, removeVacation } = load('vacation');
const b = load('backup');
const { quitMutation } = load('quitMutations');
const { emptyQuitData } = load('quitTypes');
const { emptyJournalData } = load('journalTypes');
const { planBackupReminder } = load('backupReminder');
const { planAllReminders } = load('noticePlan');
const f = load('formatting');
const now = new Date(2026, 9, 10, 12).getTime();
const h = (patch = {}) => ({ id:'h',name:'Read',icon:'📖',color:'#478C76',type:'build',target:20,unit:'pages',
  period:'daily',days:[0,1,2,3,4,5,6],increment:5,timeOfDay:'Anytime',startDate:'2026-10-01',startTime:null,
  why:'',archived:false,order:0,sample:false,inactivePeriods:[],...patch });
const log = (id, date, amount = 20, habitId = 'h') => ({ id, date, amount, habitId, note:'Note, with "quotes"\nand a new line', skipped:false, createdAt:now });
const data = (patch = {}) => ({ habits:[h()], logs:[log('l','2026-10-01')], settings:{...DEFAULT_SETTINGS,onboardingCompleted:true},
  quit:emptyQuitData(), journal:emptyJournalData(), reminders:[], timer:null, vacations:[],...patch });
const tracker = { name:'Off social media',type:'social-media',icon:'📱',color:'#478C76',quitAt:now-3*86400000,
  format:'hours',spend:5,spendPeriod:'day',minutesPerDay:30,reasons:'For my time',photos:['file://reason.jpg'],contacts:[{name:'Support',phone:'123'}],
  pledgeEnabled:false,reviewEnabled:false,pledgeReminder:null,reviewReminder:null,customMilestones:[{id:'custom',label:'Personal goal',amount:5,unit:'days'}],
  checkInTime:1200,checkInFrequency:'interval',checkInEvery:2,checkInReminder:true };
const readPhoto = async () => ({ mime:'image/jpeg',base64:'aGVsbG8=' });

test('vacation has inclusive UI dates and an exclusive stored end, across DST', () => {
  const before = data();
  const next = addVacation(before,{start:'2026-10-03',end:'2026-10-04',habitIds:['h']},'v',now);
  assert.deepEqual(next.habits[0].inactivePeriods,[{start:'2026-10-03',end:'2026-10-05',reason:'vacation'}]);
  assert.equal(c.isScheduled(next.habits[0],'2026-10-04'),false);
  assert.equal(c.isScheduled(next.habits[0],'2026-10-05'),true);
  assert.equal(before.vacations.length,0); assert.deepEqual(next.logs,before.logs);
});
test('vacation freezes a streak and retains the next completed day', () => {
  const next=addVacation(data({logs:[log('a','2026-10-01'),log('b','2026-10-04')]}),{start:'2026-10-02',end:'2026-10-03',habitIds:['h']},'v',now);
  assert.equal(c.streakAsOf(next.habits[0],'2026-10-03',next.logs,'2026-10-04',next.settings),1);
  assert.equal(c.streakAsOf(next.habits[0],'2026-10-04',next.logs,'2026-10-04',next.settings),2);
});
for (const period of ['weekly','monthly','yearly']) test(`a partly paused ${period} goal is neutral, not prorated`,()=>{
  const next=addVacation(data({habits:[h({period})]}),{start:'2026-10-03',end:'2026-10-03',habitIds:['h']},'v',now);
  assert.equal(c.getProgress(next.habits[0],next.logs,'2026-10-04','2026-10-10',next.settings).inactive,true);
});
test('selected pauses do not pause other habits or change quit counters',()=>{
  const before=data({habits:[h(),h({id:'other'})],quit:quitMutation(emptyQuitData(),{kind:'tracker',id:'q',input:tracker},now,DEFAULT_SETTINGS)});
  const next=addVacation(before,{start:'2026-10-01',end:'2026-10-02',habitIds:['h']},'v',now);
  assert.deepEqual(next.quit,before.quit); assert.equal(c.isScheduled(next.habits[1],'2026-10-01'),true);
});
test('removing one pause retains overlaps and archive history',()=>{
  let next=addVacation(data(),{start:'2026-10-02',end:'2026-10-04',habitIds:['h']},'one',now);
  next=addVacation(next,{start:'2026-10-03',end:'2026-10-05',habitIds:['h']},'two',now);
  next.habits[0].inactivePeriods.push({start:'2026-10-08',end:null,reason:'archive'});
  next=removeVacation(next,'one');
  assert.equal(next.habits[0].inactivePeriods.length,2);
  assert.equal(c.isScheduled(next.habits[0],'2026-10-02'),true);
  assert.equal(c.isScheduled(next.habits[0],'2026-10-04'),false);
  assert.equal(next.habits[0].inactivePeriods[1].reason,'archive');
});
test('pause rejects reversed, impossible, duplicate and missing selections',()=>{
  for(const input of [{start:'2026-10-04',end:'2026-10-03',habitIds:['h']},{start:'2026-02-30',end:'2026-10-03',habitIds:['h']},
    {start:'2026-10-03',end:'2026-10-04',habitIds:[]},{start:'2026-10-03',end:'2026-10-04',habitIds:['missing']},
    {start:'2026-10-03',end:'2026-10-04',habitIds:['h','h']}]) assert.throws(()=>addVacation(data(),input,'v',now));
});
test('pause does not strand an active timer',()=>{
  const before=data({timer:{habitId:'h',date:'2026-10-03'}});
  assert.throws(()=>addVacation(before,{start:'2026-10-03',end:'2026-10-04',habitIds:['h']},'v',now),/timer/);
});
test('JSON round-trip embeds photos, Mixed moods, reminders, quit history and pauses',async()=>{
  const q=quitMutation(emptyQuitData(),{kind:'tracker',id:'q',input:tracker},now,DEFAULT_SETTINGS);
  let before=data({quit:q,journal:{entries:[{id:'m',date:'2026-10-09',mood:'mixed',tags:['Happy'],note:'My day',photo:'file://reason.jpg',createdAt:now,updatedAt:now}],
    bookmarks:['mood:m'],promptsEnabled:true},reminders:[{id:'r',habitId:'h',enabled:true,days:[1,2],kind:'fixed',time:600,from:600,to:1200,every:60}]});
  before=addVacation(before,{start:'2026-10-11',end:'2026-10-12',habitIds:['h']},'v',now);
  const backup=await b.makeBackup(before,readPhoto,now), again=b.parseBackup(JSON.stringify(backup));
  assert.equal(Object.keys(again.photos).length,1);
  assert.equal(again.data.quit.trackers[0].photos[0],'backup-photo:photo-1');
  assert.equal(again.data.journal.entries[0].photo,'backup-photo:photo-1');
  assert.equal(again.data.journal.entries[0].mood,'mixed'); assert.deepEqual(again.data.quit.attempts,q.attempts);
  assert.deepEqual(again.data.vacations,before.vacations); assert.deepEqual(again.data.logs,before.logs);
  assert.equal(before.quit.trackers[0].photos[0],'file://reason.jpg');
});
test('running timers are frozen at export and are never resumed by restore',async()=>{
  const before=data({timer:{id:'timer',habitId:'h',date:'2026-10-10',unit:'minutes',mode:'stopwatch',durationMs:0,accumulatedMs:2000,resumedAt:now-5000,state:'running'}});
  const backup=await b.makeBackup(before,readPhoto,now);
  assert.equal(backup.data.timer.accumulatedMs,7000); assert.equal(backup.data.timer.state,'paused'); assert.equal(backup.data.timer.resumedAt,null);
  assert.equal(before.timer.state,'running');
  assert.equal(b.restoreData(data(),backup.data,'replace').timer.state,'paused');
});
test('missing photos fail export instead of silently omitting them',async()=>{
  const before=data({quit:quitMutation(emptyQuitData(),{kind:'tracker',id:'q',input:tracker},now,DEFAULT_SETTINGS)});
  await assert.rejects(()=>b.makeBackup(before,async()=>{throw new Error('Missing photo');},now),/Missing photo/);
});
test('unsupported, malformed, dangling and duplicate backup data is rejected',async()=>{
  const backup=await b.makeBackup(data(),readPhoto,now);
  assert.throws(()=>b.parseBackup('{'),/readable/);
  for(const change of [
    o=>o.version=999,o=>o.data.logs[0].habitId='missing',o=>o.data.logs.push(o.data.logs[0]),
    o=>o.data.logs[0].amount='20',o=>o.data.habits[0].startDate='2026-02-30',o=>o.data.settings.dayEndsAt=1440,
    o=>o.data.settings='broken',o=>o.data.quit='broken',o=>o.data.journal=[],o=>o.data.unknownFutureField='do not discard',
    o=>o.data.journal.entries.push({id:'m',date:'2026-10-09',mood:0,tags:[],note:'',photo:null,createdAt:now,updatedAt:now}),
    o=>o.photos['photo-1']={mime:'text/html',base64:'aGVsbG8='},
  ]) { const copy=structuredClone(backup); change(copy); assert.throws(()=>b.parseBackup(JSON.stringify(copy))); }
});
test('check-in references and active quit attempts are validated',async()=>{
  const before=data({quit:quitMutation(emptyQuitData(),{kind:'tracker',id:'q',input:{...tracker,photos:[]}},now,DEFAULT_SETTINGS)});
  const backup=await b.makeBackup(before,readPhoto,now);
  backup.data.quit.checkIns=[{trackerId:'q',attemptId:'missing',date:'2026-10-09',refrained:true,confirmedAt:now,note:''}];
  assert.throws(()=>b.parseBackup(JSON.stringify(backup)),/attempt/);
  backup.data.quit.checkIns=[]; backup.data.quit.attempts=[];
  assert.throws(()=>b.parseBackup(JSON.stringify(backup)),/history/);
});
test('merge is idempotent and keeps current habit history and settings',()=>{
  const before=data(), incoming=data({habits:[h({name:'Changed'}),h({id:'new',name:'Walk'})],
    logs:[log('l','2026-10-01',1),log('incoming','2026-10-02',10),log('new-log','2026-10-09',20,'new')],
    settings:{...DEFAULT_SETTINGS,currency:'USD'}});
  const merged=b.restoreData(before,incoming,'merge');
  assert.equal(merged.habits[0].name,'Read'); assert.equal(merged.logs[0].amount,20); assert.equal(merged.logs.length,2);
  assert.equal(merged.settings.currency,'AUD'); assert.equal(merged.habits[1].order,1);
  assert.deepEqual(b.restoreData(merged,incoming,'merge'),merged);
});
test('merge adds complete new quit tracker history without resetting existing attempts',()=>{
  const q=quitMutation(emptyQuitData(),{kind:'tracker',id:'q',input:{...tracker,photos:[]}},now,DEFAULT_SETTINGS);
  const incoming=data({quit:q});
  const merged=b.restoreData(data(),incoming,'merge');
  assert.deepEqual(merged.quit.attempts,q.attempts);
  assert.deepEqual(b.restoreData(merged,incoming,'merge').quit,merged.quit);
});
test('replace restores tracking data but retains this device lock and skips onboarding',()=>{
  const before=data({settings:{...DEFAULT_SETTINGS,appLockEnabled:true}}), incoming=data({habits:[],logs:[],settings:{...DEFAULT_SETTINGS,currency:'EUR',appLockEnabled:false}});
  const restored=b.restoreData(before,incoming,'replace');
  assert.equal(restored.habits.length,0); assert.equal(restored.settings.currency,'EUR');
  assert.equal(restored.settings.appLockEnabled,true); assert.equal(restored.settings.onboardingCompleted,true);
  assert.equal(before.habits.length,1);
});
test('merge rejects ID collisions in new history instead of dropping its records',()=>{
  const current=data({logs:[log('shared','2026-10-01')]});
  const imported=data({habits:[h({id:'new'})],logs:[log('shared','2026-10-01',20,'new')]});
  assert.throws(()=>b.restoreData(current,imported,'merge'),/shares IDs/);
  const input={...tracker,photos:[]};
  const q1=quitMutation(emptyQuitData(),{kind:'tracker',id:'q1',input},now,DEFAULT_SETTINGS);
  const q2=quitMutation(emptyQuitData(),{kind:'tracker',id:'q2',input},now,DEFAULT_SETTINGS);
  q2.attempts[0].id=q1.attempts[0].id;
  assert.throws(()=>b.restoreData(data({quit:q1}),data({quit:q2}),'merge'),/shares IDs/);
});
test('CSV distinguishes retained quit notes from confirmations and Mixed from numeric moods',()=>{
  const q=quitMutation(emptyQuitData(),{kind:'tracker',id:'q',input:{...tracker,photos:[]}},now,DEFAULT_SETTINGS);
  q.checkIns=[{trackerId:'q',attemptId:q.attempts[0].id,date:'2026-10-08',refrained:false,confirmedAt:now,note:'Retained note'}];
  const csv=b.exportLogsCsv(data({quit:q,journal:{...emptyJournalData(),entries:[{id:'mixed-csv',date:'2026-10-08',mood:'mixed',tags:['happy'],note:'Varied',photo:null,createdAt:1,updatedAt:1}]}}));
  assert.ok(csv.includes('"note_only"')); assert.ok(csv.includes('"mixed","","recorded"'));
});
test('CSV safely quotes notes, Unicode and neutralizes spreadsheet formulas',()=>{
  const before=data({habits:[h({name:'=SUM(A1:A2)'})],logs:[log('l','2026-10-01')]});
  const csv=b.exportLogsCsv(before);
  assert.ok(csv.startsWith('\uFEFF')); assert.ok(csv.includes(`"'=SUM(A1:A2)"`));
  assert.ok(csv.includes('Note, with ""quotes""\nand a new line')); assert.ok(csv.includes('"20","pages"'));
  const signed=b.exportLogsCsv(data({logs:[{...log('signed','2026-10-01',-4),note:'  =SUM(A1:A2)'}]}));
  assert.ok(signed.includes('"-4"')); assert.ok(signed.includes(`"'  =SUM(A1:A2)"`));
});
test('monthly reminder uses local calendar months and does not assume 30 days',()=>{
  const s={...DEFAULT_SETTINGS,backupReminder:true,notifications:true};
  const plan=planBackupReminder(s,new Date(2026,0,31,12).getTime())[0];
  assert.equal(new Date(plan.at).getMonth(),1); assert.equal(new Date(plan.at).getDate(),1); assert.equal(new Date(plan.at).getHours(),10);
  assert.equal(planBackupReminder({...s,notifications:false},now).length,0);
  assert.equal(planBackupReminder({...s,backupReminder:false},now).length,0);
});
test('an export this month prevents another reminder on this month’s first day',()=>{
  const s={...DEFAULT_SETTINGS,backupReminder:true,notifications:true,lastBackupAt:new Date(2026,9,1,9).getTime()};
  assert.equal(new Date(planBackupReminder(s,new Date(2026,9,1,9,30).getTime())[0].at).getMonth(),10);
});
test('combined reminder capacity reserves the backup slot, and honors zero capacity',()=>{
  const before=data({settings:{...DEFAULT_SETTINGS,backupReminder:true,notifications:true}});
  assert.equal(planAllReminders(before,now,1)[0].kind,'backup'); assert.deepEqual(planAllReminders(before,now,0),[]);
});
test('locale choices change grouped numbers and money, not numeric data',()=>{
  f.configureNumberFormat('en-AU'); assert.equal(f.formatNumber(1234.5),'1,234.5');
  f.configureNumberFormat('de-DE'); assert.equal(f.formatNumber(1234.5),'1.234,5');
  assert.ok(f.formatMoney(12.5,'EUR').includes('12,50'));
  f.configureNumberFormat('system','en-AU'); assert.equal(f.formatNumber(1234.5),'1,234.5');
});
