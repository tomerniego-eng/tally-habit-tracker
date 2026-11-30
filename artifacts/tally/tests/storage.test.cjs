const test = require('node:test');
const assert = require('node:assert/strict');
const { join } = require('node:path');
const Module = require('node:module');
const { DatabaseSync } = require('node:sqlite');
const build = process.env.TALLY_TEST_BUILD;
const { DEFAULT_SETTINGS } = require(join(build, 'types.js'));
const { effectiveDate } = require(join(build, 'calculations.js'));
const { prepareAmount, setArchiveState } = require(join(build, 'mutations.js'));

const sql = new DatabaseSync(':memory:');
sql.exec(`CREATE TABLE habits(id TEXT PRIMARY KEY NOT NULL,data TEXT NOT NULL);
  CREATE TABLE logs(id TEXT PRIMARY KEY NOT NULL,habit_id TEXT NOT NULL REFERENCES habits(id) ON DELETE CASCADE,date TEXT NOT NULL,amount REAL NOT NULL,note TEXT NOT NULL DEFAULT '',skipped INTEGER NOT NULL DEFAULT 0,created_at REAL NOT NULL);
  CREATE INDEX logs_habit_date ON logs(habit_id,date);
  CREATE TABLE preferences(key TEXT PRIMARY KEY NOT NULL,value TEXT NOT NULL);
  PRAGMA user_version=1;`);
const legacy = { id:'personal',name:'My habit',icon:'🌱',color:'#478C76',type:'build',target:20,unit:'minutes',period:'daily',days:[0,1,2,3,4,5,6],increment:5,timeOfDay:'Anytime',startDate:'2026-01-01',why:'Keep me',archived:false,order:0,sample:false };
sql.prepare('INSERT INTO habits VALUES (?,?)').run('personal',JSON.stringify(legacy));
sql.prepare('INSERT INTO habits VALUES (?,?)').run('old-archive',JSON.stringify({...legacy,id:'old-archive',archived:true,order:1,sample:true}));
sql.prepare('INSERT INTO logs VALUES (?,?,?,?,?,?,?)').run('keep-log','personal','2026-10-01',5,'Keep my note',0,1);
sql.prepare('INSERT INTO preferences VALUES (?,?)').run('settings',JSON.stringify({...DEFAULT_SETTINGS,dayEndsAt:180}));
const adapter = {
  execAsync: async query => sql.exec(query),
  getFirstAsync: async (query,...args) => sql.prepare(query).get(...args) ?? null,
  getAllAsync: async (query,...args) => sql.prepare(query).all(...args),
  runAsync: async (query,...args) => sql.prepare(query).run(...args),
  withTransactionAsync: async fn => {
    sql.exec('BEGIN');
    try { await fn(); sql.exec('COMMIT'); } catch(error) { sql.exec('ROLLBACK'); throw error; }
  },
};
const originalLoad = Module._load;
Module._load = function(name,...rest) {
  return name === 'expo-sqlite' ? {openDatabaseAsync:async()=>adapter} : originalLoad.call(this,name,...rest);
};
const storage = require(join(build,'storage.js'));
Module._load = originalLoad;

test('vacation metadata and inactive ranges survive native SQLite reload',async()=>{
  const before=await storage.readData();
  const { addVacation }=require(join(build,'vacation.js'));
  const after=addVacation(before,{start:'2027-01-03',end:'2027-01-05',habitIds:['personal']},'native-pause',Date.now());
  await storage.persistData(before,after);
  const loaded=await storage.readData();
  assert.deepEqual(loaded.vacations,after.vacations);
  assert.deepEqual(loaded.habits.find(h=>h.id==='personal').inactivePeriods,after.habits.find(h=>h.id==='personal').inactivePeriods);
  await storage.persistData(loaded,before);
});
test('failed native pause preference write rolls back habits, logs and settings together',async()=>{
  const before=await storage.readData();
  const { addVacation }=require(join(build,'vacation.js'));
  const after=addVacation({...before,settings:{...before.settings,currency:'EUR'}},{start:'2027-02-01',end:'2027-02-02',habitIds:['personal']},'failed-pause',Date.now());
  sql.exec(`CREATE TRIGGER reject_phase5 BEFORE INSERT ON preferences WHEN NEW.key='phase5' BEGIN SELECT RAISE(ABORT,'simulated pause failure'); END;`);
  try { await assert.rejects(()=>storage.persistData(before,after),/simulated pause failure/); }
  finally { sql.exec('DROP TRIGGER reject_phase5'); }
  assert.deepEqual(await storage.readData(),before);
});
test('restore updates log ownership and timestamps when IDs already exist',async()=>{
  const before=await storage.readData();
  const added={...legacy,id:'restore-owner'};
  const original={id:'restore-log',habitId:'personal',date:'2026-01-01',amount:2,note:'before',skipped:false,createdAt:1};
  const first={...before,habits:[...before.habits,added],logs:[...before.logs,original]};
  await storage.persistData(before,first);
  const second={...first,logs:first.logs.map(l=>l.id===original.id?{...l,habitId:added.id,createdAt:2,note:'after'}:l)};
  await storage.persistData(first,second);
  const loaded=await storage.readData();
  assert.equal(loaded.logs.find(l=>l.id===original.id).habitId,added.id);
  assert.equal(loaded.logs.find(l=>l.id===original.id).createdAt,2);
  await storage.persistData(loaded,before);
});

test('native SQLite v1→v5 migration retains every habit, amount, note and preference',async()=>{
  const data=await storage.readData();
  assert.equal(sql.prepare('PRAGMA user_version').get().user_version,5);
  assert.deepEqual(data.journal,require(join(build,'journalTypes.js')).emptyJournalData());
  assert.deepEqual(data.reminders,[]); assert.equal(data.timer,null);
  assert.deepEqual(data.quit,require(join(build,'quitTypes.js')).emptyQuitData());
  assert.equal(data.habits.length,2); assert.equal(data.logs.length,1);
  assert.equal(data.habits[0].why,'Keep me'); assert.equal(data.habits[0].increment,5);
  assert.equal(data.logs[0].amount,5); assert.equal(data.logs[0].note,'Keep my note');
  assert.equal(data.settings.dayEndsAt,180);
  const date=effectiveDate(new Date(),180);
  assert.deepEqual(data.habits[1].inactivePeriods,[{start:date,end:null,reason:'archive'}]);
  assert.deepEqual(await storage.readData(),data);
});
test('quit trackers, attempts, photos, quotes, urges and new settings survive native SQLite reload',async()=>{
  const before=await storage.readData();
  const {quitMutation}=require(join(build,'quitMutations.js'));
  const time=Date.now(), input={name:'Test quitter',type:'vaping',icon:'🌱',color:'#2E6B65',quitAt:time-20*86400000,format:'hours',
    spend:70,spendPeriod:'week',minutesPerDay:45,reasons:'Test reason',photos:['file:///documents/quit-reasons/test.jpg'],
    contacts:[{name:'Test supporter',phone:'123456'}],pledgeEnabled:true,reviewEnabled:true,pledgeReminder:480,reviewReminder:1200,customMilestones:[]};
  let quit=quitMutation(before.quit,{kind:'tracker',input,id:'test-quit'},time,before.settings);
  quit=quitMutation(quit,{kind:'urge',id:'test-urge',input:{trackerId:'test-quit',intensity:7,triggers:['stress'],resisted:true,note:'Keep urge note'}},time,before.settings);
  quit=quitMutation(quit,{kind:'reset',trackerId:'test-quit',at:time,note:'Keep reset note',trigger:'stress',id:'test-attempt'},time,before.settings);
  quit=quitMutation(quit,{kind:'rotateQuote',surface:'daily'},time,before.settings);
  const after={...before,quit,settings:{...before.settings,currency:'USD',quitDefaultFormat:'hours',quotesEnabled:false}};
  await storage.persistData(before,after);
  const loaded=await storage.readData();
  assert.deepEqual(loaded.quit,quit); assert.deepEqual(loaded.logs,before.logs);
  assert.deepEqual(loaded.timer,before.timer); assert.deepEqual(loaded.reminders,before.reminders);
  assert.equal(loaded.settings.currency,'USD'); assert.equal(loaded.settings.quotesEnabled,false);
  assert.equal(loaded.quit.attempts.length,2); assert.equal(loaded.quit.urges[0].note,'Keep urge note');
});
test('dragged quit card order persists after native reload without changing tracker history',async()=>{
  const before=await storage.readData();
  const {quitMutation}=require(join(build,'quitMutations.js'));
  const time=Date.now(), input={name:'Drag tracker',type:'caffeine',icon:'🌱',color:'#2E6B65',quitAt:time-86400000,
    format:null,spend:0,spendPeriod:'day',minutesPerDay:0,reasons:'',photos:[],contacts:[],
    pledgeEnabled:false,reviewEnabled:false,pledgeReminder:480,reviewReminder:1200,customMilestones:[]};
  let quit=quitMutation(before.quit,{kind:'tracker',input,id:'drag-one'},time,before.settings);
  quit=quitMutation(quit,{kind:'tracker',input:{...input,name:'Another title'},id:'drag-two'},time,before.settings);
  quit=quitMutation(quit,{kind:'archive',trackerId:'drag-one',archived:true},time,before.settings);
  const history=quit.attempts,urges=quit.urges;
  const active=quit.trackers.filter(t=>!t.archived).sort((a,b)=>a.order-b.order).map(t=>t.id).reverse();
  quit=quitMutation(quit,{kind:'order',ids:active},time,before.settings);
  await storage.persistData(before,{...before,quit});
  const loaded=await storage.readData();
  assert.deepEqual(loaded.quit.trackers.filter(t=>!t.archived).sort((a,b)=>a.order-b.order).map(t=>t.id),active);
  assert.equal(loaded.quit.trackers.find(t=>t.id==='drag-one').archived,true);
  assert.deepEqual(loaded.quit.attempts,history);assert.deepEqual(loaded.quit.urges,urges);
  assert.deepEqual(loaded.logs,before.logs);assert.deepEqual(loaded.timer,before.timer);
});
test('quit-data write failure rolls back all settings changes atomically',async()=>{
  const before=await storage.readData(), original=adapter.runAsync;
  adapter.runAsync=async(query,...args)=>{
    if(query.includes("VALUES ('phase3'")) throw new Error('Simulated disk write failure');
    return original(query,...args);
  };
  try {
    await assert.rejects(()=>storage.persistData(before,{...before,quit:{...before.quit,celebrated:['should-not-save']},settings:{...before.settings,currency:'EUR'}}));
    assert.deepEqual(await storage.readData(),before);
  } finally {adapter.runAsync=original;}
});
test('tap amount and custom log persist together, including after reading again',async()=>{
  const before=await storage.readData();
  const date=effectiveDate(new Date(),before.settings.dayEndsAt);
  const prepared=prepareAmount(before.habits[0],before.logs,date,7,true);
  const after={...before,habits:before.habits.map(h=>h.id==='personal'?prepared.habit:h),
    logs:[...before.logs,{id:'custom-log',habitId:'personal',date,amount:7,note:'',skipped:false,createdAt:2}]};
  await storage.persistData(before,after);
  const reread=await storage.readData();
  assert.equal(reread.habits[0].increment,7);
  assert.equal(reread.logs.find(l=>l.id==='custom-log').amount,7);
  assert.equal(reread.logs.find(l=>l.id==='keep-log').note,'Keep my note');
});
test('mixed and same-day moods, start time and quit schedule survive native storage round-trip',async()=>{
  const before=await storage.readData();
  const date=effectiveDate(new Date(),before.settings.dayEndsAt);
  const {journalMutation}=require(join(build,'journal.js'));
  const {emptyJournalData}=require(join(build,'journalTypes.js'));
  let journal=journalMutation(before.journal??emptyJournalData(),{kind:'save',id:'mixed-native',input:{date,mood:'mixed',tags:['Work'],note:'Mixed day',photo:null}},date,10);
  journal=journalMutation(journal,{kind:'save',id:'numeric-native',input:{date,mood:5,tags:['Calm'],note:'Later check-in',photo:null}},date,11);
  const tracker={id:'schedule-native',name:'Caffeine',icon:'',color:'#2E6B65',type:'caffeine',quitAt:Date.now(),format:null,archived:false,order:0,
    spend:0,spendPeriod:'day',minutesPerDay:0,reasons:'',photos:[],contacts:[],pledgeEnabled:false,reviewEnabled:false,pledgeReminder:null,reviewReminder:null,customMilestones:[],
    checkInTime:1290,checkInFrequency:'interval',checkInEvery:2,checkInDays:[1,4],checkInReminder:true};
  const after={...before,journal,habits:before.habits.map(h=>({...h,startTime:'08:30'})),
    quit:{...before.quit,trackers:[...(before.quit?.trackers??[]),tracker]}};
  await storage.persistData(before,after);
  const reread=await storage.readData();
  assert.equal(reread.journal.entries.find(e=>e.id==='mixed-native').mood,'mixed');
  assert.equal(reread.journal.entries.find(e=>e.id==='numeric-native').note,'Later check-in');
  assert.equal(reread.habits[0].startTime,'08:30');
  assert.deepEqual(reread.quit.trackers.find(t=>t.id===tracker.id),tracker);
  for(const entry of before.journal?.entries??[]) assert.deepEqual(reread.journal.entries.find(e=>e.id===entry.id),entry);
});
test('one-off subtraction persists and reloads without changing quick-add or earlier notes',async()=>{
  const before=await storage.readData();
  const date=effectiveDate(new Date(),before.settings.dayEndsAt);
  const habit=before.habits.find(h=>h.id==='personal');
  const prepared=prepareAmount(habit,before.logs,date,-4,true);
  const after={...before,habits:before.habits.map(h=>h.id==='personal'?prepared.habit:h),
    logs:[...before.logs,{id:'correction-log',habitId:'personal',date,amount:prepared.amount,note:'',skipped:false,createdAt:3}]};
  await storage.persistData(before,after);
  const reread=await storage.readData();
  assert.equal(reread.habits.find(h=>h.id==='personal').increment,habit.increment);
  assert.equal(reread.logs.find(l=>l.id==='correction-log').amount,-4);
  assert.equal(reread.logs.find(l=>l.id==='keep-log').note,'Keep my note');
  for(const entry of before.logs) assert.deepEqual(reread.logs.find(l=>l.id===entry.id),entry);
});
test('failed SQLite log write rolls back increment update instead of partially saving',async()=>{
  const before=await storage.readData();
  const after={...before,habits:before.habits.map(h=>h.id==='personal'?{...h,increment:99}:h),
    logs:[...before.logs,{id:'bad-log',habitId:'nonexistent',date:'2026-10-07',amount:99,note:'',skipped:false,createdAt:3}]};
  await assert.rejects(()=>storage.persistData(before,after));
  assert.deepEqual(await storage.readData(),before);
});
test('native archive/restore date ranges survive re-read without removing history',async()=>{
  const before=await storage.readData();
  const h=setArchiveState(setArchiveState(before.habits[0],true,'2026-10-03'),false,'2026-10-05');
  const after={...before,habits:before.habits.map(x=>x.id===h.id?h:x)};
  await storage.persistData(before,after);
  const reread=await storage.readData();
  assert.deepEqual(reread.habits[0].inactivePeriods,h.inactivePeriods);
  assert.deepEqual(reread.logs,before.logs);
});
test('timer, reminder and settings changes survive native SQLite re-read',async()=>{
  const before=await storage.readData();
  const timer={id:'saved-timer',habitId:'personal',date:effectiveDate(),unit:'minutes',mode:'stopwatch',durationMs:0,accumulatedMs:12000,resumedAt:null,state:'paused'};
  const reminders=[{id:'saved-reminder',habitId:'personal',enabled:true,days:[1,3,5],kind:'fixed',time:540,from:540,to:1020,every:60}];
  const after={...before,timer,reminders,settings:{...before.settings,appearance:'dark',sounds:false,accentColor:'#6F7FD6'}};
  await storage.persistData(before,after);
  const reread=await storage.readData();
  assert.deepEqual(reread.timer,timer);assert.deepEqual(reread.reminders,reminders);
  assert.equal(reread.settings.appearance,'dark');assert.equal(reread.settings.sounds,false);
  assert.deepEqual(reread.logs,before.logs);
});
test('timer log and session clear are atomic; failed log retains the session',async()=>{
  const before=await storage.readData();
  const bad={...before,timer:null,logs:[...before.logs,{id:'invalid-timer-log',habitId:'missing',date:effectiveDate(),amount:1,note:'',skipped:false,createdAt:100}]};
  await assert.rejects(()=>storage.persistData(before,bad));
  assert.deepEqual((await storage.readData()).timer,before.timer);
  const after={...before,timer:null,logs:[...before.logs,{id:'timer-saved-timer',habitId:'personal',date:effectiveDate(),amount:0.2,note:'Timer note',skipped:false,createdAt:100}]};
  await storage.persistData(before,after);
  const reread=await storage.readData();
  assert.equal(reread.timer,null);assert.equal(reread.logs.find(l=>l.id==='timer-saved-timer').amount,0.2);
});
test('journal, bookmarks, photo references and signed/zero measure readings survive native reload',async()=>{
  const before=await storage.readData();
  const measure={...before.habits[0],id:'p4-measure',name:'Temperature',type:'measure',target:0,period:'daily',archived:false,inactivePeriods:[]};
  const logs=[
    {id:'p4-negative',habitId:measure.id,date:'2026-01-01',amount:-2.5,note:'Cold',skipped:false,createdAt:123,reading:true},
    {id:'p4-zero',habitId:measure.id,date:'2026-01-02',amount:0,note:'Zero reading',skipped:false,createdAt:124,reading:true},
    {id:'p4-note',habitId:measure.id,date:'2026-01-02',amount:0,note:'Only a note',skipped:false,createdAt:125,reading:false},
  ];
  const journal={entries:[{id:'p4-mood',date:'2026-01-01',mood:4,tags:['Sleep','Personal'],note:'Keep my journal',photo:'file:///documents/quit-reasons/mood.jpg',createdAt:1,updatedAt:2}],bookmarks:['mood:p4-mood','habit:p4-note'],promptsEnabled:true};
  await storage.persistData(before,{...before,habits:[...before.habits,measure],logs:[...before.logs,...logs],journal});
  const after=await storage.readData();
  assert.deepEqual(after.journal,journal);
  assert.deepEqual(after.logs.filter(l=>l.habitId===measure.id),logs);
  assert.deepEqual(after.logs.filter(l=>l.habitId!==measure.id),before.logs);
  assert.deepEqual(after.quit,before.quit); assert.deepEqual(after.settings,before.settings);
});
test('journal write failure rolls back unrelated changes and existing journal atomically',async()=>{
  const before=await storage.readData();
  sql.exec("CREATE TRIGGER fail_p4 BEFORE INSERT ON preferences WHEN NEW.key='phase4' BEGIN SELECT RAISE(ABORT, 'Test journal failure'); END;");
  await assert.rejects(()=>storage.persistData(before,{...before,settings:{...before.settings,currency:'NZD'},journal:{...before.journal,promptsEnabled:false}}),/Test journal failure/);
  assert.deepEqual(await storage.readData(),before);
  sql.exec('DROP TRIGGER fail_p4');
});
test('browser v1 upgrade is durable and retains archived and personal histories',async()=>{
  const entries=new Map();
  global.localStorage={getItem:key=>entries.get(key)??null,setItem:(key,value)=>entries.set(key,value)};
  const before={habits:[legacy,{...legacy,id:'old',archived:true}],logs:[{id:'note',habitId:'personal',date:'2026-10-01',amount:5,note:'Keep',skipped:false,createdAt:1}],settings:DEFAULT_SETTINGS};
  entries.set('tally-browser-preview-v1',JSON.stringify({schemaVersion:1,data:before}));
  const web=require(join(build,'storage.web.js'));
  const after=await web.readData();
  assert.deepEqual(after.logs,before.logs);
  assert.equal(after.habits.length,2);
  assert.equal(JSON.parse(entries.get('tally-browser-preview-v1')).schemaVersion,5);
  assert.deepEqual(await web.readData(),after);
  const changed={...after,habits:after.habits.map(h=>({...h,increment:7}))};
  await web.persistData(after,changed);
  assert.deepEqual(await web.readData(),changed);
  entries.set('tally-browser-preview-v1',JSON.stringify({schemaVersion:999,data:before}));
  await assert.rejects(()=>web.readData(),/unsupported version/);
  delete global.localStorage;
});
