const test = require('node:test');
const assert = require('node:assert/strict');
const { join } = require('node:path');

// Exercise the installed SDK's import-time registration, not just our adapter
// mocks: an unguarded push-token listener makes Android Expo Go fail before
// any route can render, even when the app only schedules local reminders.
function loadSDKRegistration({ expoGo, os }) {
 const { readFileSync } = require('node:fs');
 const { dirname } = require('node:path');
 const { runInNewContext } = require('node:vm');
 const ts = require('typescript');
 const sdkRoot = dirname(require.resolve('expo-notifications/package.json'));
 const source = readFileSync(join(sdkRoot, 'src', 'DevicePushTokenAutoRegistration.fx.ts'), 'utf8');
 const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
 let registrations = 0;
 const mocked = {
  'abort-controller/polyfill': {},
  expo: { isRunningInExpoGo: () => expoGo },
  'expo-modules-core': { Platform: { OS: os }, UnavailabilityError: Error },
  './ServerRegistrationModule': { getRegistrationInfoAsync: async () => null },
  './TokenEmitter': { addPushTokenListener: () => {
   if (expoGo && os === 'android') throw new Error('Remote push is unavailable in Android Expo Go');
   registrations++; return { remove() {} };
  } },
  './getDevicePushTokenAsync': { getDevicePushTokenAsync: async () => { throw new Error('Startup must not request a push token'); } },
  './utils/updateDevicePushTokenAsync': { hasDeviceTokenChangedAsync: async () => false, updateDevicePushTokenAsync: async () => {} },
 };
 const mod = { exports: {} };
 runInNewContext(compiled, {
  module: mod, exports: mod.exports, AbortController, console: { warn() {} },
  require: name => {
   if (!(name in mocked)) throw new Error(`Unexpected notification bootstrap import: ${name}`);
   return mocked[name];
  },
 }, { filename: 'notification-sdk-startup.cjs' });
 return registrations;
}
test('installed notification SDK imports without remote-push registration in Android Expo Go', () => {
 assert.equal(loadSDKRegistration({ expoGo: true, os: 'android' }), 0);
});
test('notification SDK retains native push registration outside Android Expo Go', () => {
 assert.equal(loadSDKRegistration({ expoGo: false, os: 'android' }), 1);
 assert.equal(loadSDKRegistration({ expoGo: true, os: 'ios' }), 1);
});
const Module = require('node:module');
const build = process.env.TALLY_TEST_BUILD;
const { DEFAULT_SETTINGS } = require(join(build,'types.js'));
let pending=[],scheduled=[],cancelled=[],permission={granted:true},handler=null,listener=null,last=null,cleared=0;
let failSchedule=false;
const native = {
 IosAuthorizationStatus:{PROVISIONAL:2},AndroidImportance:{DEFAULT:3},SchedulableTriggerInputTypes:{DATE:'date'},
 setNotificationHandler:v=>{handler=v;},
 getPermissionsAsync:async()=>permission,
 requestPermissionsAsync:async()=>permission,
 getAllScheduledNotificationsAsync:async()=>pending,
 cancelScheduledNotificationAsync:async id=>{cancelled.push(id);},
 scheduleNotificationAsync:async n=>{if(failSchedule)throw new Error('OS scheduling failed');scheduled.push(n);return n.identifier;},
 setNotificationChannelAsync:async()=>{},
 addNotificationResponseReceivedListener:fn=>{listener=fn;return {remove:()=>{listener=null;}};},
 getLastNotificationResponseAsync:async()=>last,
 clearLastNotificationResponseAsync:async()=>{last=null;cleared++;},
};
const original=Module._load;
Module._load=function(name,...rest){
 if(name==='expo-notifications')throw new Error("Cannot find native module 'ExpoTopicSubscriptionModule'");
 if(name.startsWith('expo-notifications/build/')) {
  if(/topic|push|Token|Registration/i.test(name)) throw new Error(`Unsupported Expo Go notification module: ${name}`);
  return native;
 }
 if(name==='react-native')return {Platform:{OS:'ios'}};
 return original.call(this,name,...rest);
};
const service=require(join(build,'notifications.js'));
Module._load=original;
test('local reminder adapter loads when remote push and topic-subscription modules are absent', () => {
 assert.equal(service.notificationSupported, true);
 assert.equal(typeof service.requestNotificationPermission, 'function');
 assert.equal(typeof service.synchronizeNotifications, 'function');
 assert.equal(typeof service.subscribeNotificationTaps, 'function');
});
const h={id:'h',name:'Meditate',icon:'🌿',color:'#2E6B65',type:'build',target:20,unit:'minutes',period:'daily',days:[0,1,2,3,4,5,6],increment:5,
 timeOfDay:'Anytime',startDate:'2020-01-01',why:'',archived:false,inactivePeriods:[],order:0,sample:false};
const data=extra=>({habits:[h],logs:[],settings:{...DEFAULT_SETTINGS,notifications:true},reminders:[{id:'r',habitId:'h',enabled:true,days:[0,1,2,3,4,5,6],kind:'interval',time:0,from:0,to:1439,every:1}],timer:null,...extra});
function reset(){pending=[];scheduled=[];cancelled=[];permission={granted:true};last=null;cleared=0;failSchedule=false;}
test('native scheduler reserves a countdown slot and preserves unrelated notifications',async()=>{
 reset();
 pending=[{identifier:'external1',content:{data:{owner:'other'}}},{identifier:'external2',content:{data:{}}},
  {identifier:'old-tally',content:{data:{owner:'tally-local-v1'}}}];
 const timer={id:'timer',habitId:'h',date:'2026-10-07',unit:'minutes',mode:'countdown',durationMs:60000,accumulatedMs:0,resumedAt:Date.now(),state:'running'};
 const status=await service.synchronizeNotifications(data({timer}));
 assert.deepEqual(cancelled,['old-tally']); assert.equal(status.scheduled,62); assert.equal(status.permission,'granted');
 assert.equal(scheduled[0].identifier,'tally-timer-timer'); assert.equal(scheduled[0].content.data.timerId,'timer');
 assert.equal(scheduled[0].trigger.date.getTime(),timer.resumedAt+60000);
 assert.equal(scheduled.filter(n=>n.content.data.reminderId==='r').length,61);
 assert.ok(scheduled.every(n=>n.content.data.habitId==='h'));
});
test('master switch cancels only owned notifications and suppresses foreground alerts',async()=>{
 reset();pending=[{identifier:'owned',content:{data:{owner:'tally-local-v1'}}},{identifier:'external',content:{data:{}}}];
 const status=await service.synchronizeNotifications(data({settings:{...DEFAULT_SETTINGS,notifications:false}}));
 assert.deepEqual(cancelled,['owned']); assert.equal(status.scheduled,0); assert.equal(scheduled.length,0);
 const presentation=await handler.handleNotification();
 assert.equal(presentation.shouldShowBanner,false);assert.equal(presentation.shouldPlaySound,false);
});
test('sound preference controls native content and foreground handler',async()=>{
 reset();await service.synchronizeNotifications(data({settings:{...DEFAULT_SETTINGS,notifications:true,sounds:false}}));
 assert.ok(scheduled.every(n=>n.content.sound===false));
 const presentation=await handler.handleNotification();
 assert.equal(presentation.shouldShowBanner,true);assert.equal(presentation.shouldPlaySound,false);
});
test('denied permissions schedule nothing without deleting saved definitions',async()=>{
 reset();permission={granted:false};const before=data({});
 const status=await service.synchronizeNotifications(before);
 assert.equal(status.permission,'denied');assert.equal(scheduled.length,0);assert.equal(before.reminders.length,1);
 assert.equal(await service.requestNotificationPermission(),false);
});
test('provisional iOS permission is usable',async()=>{
 reset();permission={granted:false,ios:{status:2}};
 assert.equal(await service.requestNotificationPermission(),true);
 assert.equal((await service.synchronizeNotifications(data({}))).permission,'granted');
});
test('no OS capacity and scheduling failures are explicit',async()=>{
 reset();pending=Array.from({length:64},(_,i)=>({identifier:`other-${i}`,content:{data:{}}}));
 const status=await service.synchronizeNotifications(data({}));
 assert.equal(status.scheduled,0);assert.match(status.error,/64 notification slots/);
 reset();failSchedule=true;
 await assert.rejects(()=>service.synchronizeNotifications(data({})),/OS scheduling failed/);
});
test('notification taps route correct habit/timer and consume cold-start response',async()=>{
 reset();const opened=[];
 last={notification:{request:{content:{data:{owner:'tally-local-v1',habitId:'h',timerId:'timer'}}}}};
 const unsubscribe=service.subscribeNotificationTaps((...args)=>opened.push(args));
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(opened,[['h','timer']]);assert.equal(cleared,1);
 listener({notification:{request:{content:{data:{owner:'other',habitId:'x'}}}}});
 assert.equal(opened.length,1);
 listener({notification:{request:{content:{data:{owner:'tally-local-v1',habitId:'h'}}}}});
 assert.deepEqual(opened.at(-1),['h',undefined]);unsubscribe();assert.equal(listener,null);
});
test('browser notification adapter reports unsupported, not successful delivery',async()=>{
 const web=require(join(build,'notifications.web.js'));
 assert.equal(web.notificationSupported,false);assert.equal(await web.requestNotificationPermission(),false);
 assert.deepEqual(await web.synchronizeNotifications(data({})),{permission:'unavailable',scheduled:0,error:null});
});
test('obsolete notification refresh stops promptly rather than delaying a timer pause',async()=>{
 reset();let current=true;
 const schedule=native.scheduleNotificationAsync;
 native.scheduleNotificationAsync=async n=>{const id=await schedule(n);current=false;return id;};
 try {
  await service.synchronizeNotifications(data({}),()=>current);
  assert.equal(scheduled.length,1);
  current=false;reset();
  await service.synchronizeNotifications(data({}),()=>current);
  assert.equal(scheduled.length,0);assert.equal(cancelled.length,0);
 } finally {native.scheduleNotificationAsync=schedule;}
});
test('quit check-ins share the native budget with habit timer and external notifications',async()=>{
  reset();
  const {emptyQuitData}=require(join(build,'quitTypes.js'));
  const {quitMutation}=require(join(build,'quitMutations.js'));
  const time=Date.now(),input={name:'Test',type:'custom',icon:'🌱',color:'#2E6B65',quitAt:time-86400000,format:null,
    spend:0,spendPeriod:'day',minutesPerDay:0,reasons:'',photos:[],contacts:[],pledgeEnabled:false,reviewEnabled:false,pledgeReminder:null,reviewReminder:null,customMilestones:[]};
  let quit=quitMutation(emptyQuitData(),{kind:'tracker',id:'q',input},time,DEFAULT_SETTINGS);
  quit=quitMutation(quit,{kind:'urge',id:'u',input:{trackerId:'q',intensity:5,triggers:[],resisted:true,note:''}},time,DEFAULT_SETTINGS);
  quit=quitMutation(quit,{kind:'sos',trackerId:'q'},time,DEFAULT_SETTINGS);
  pending=[{identifier:'external',content:{data:{}}}];
  const timer={id:'timer',habitId:'h',date:'2026-10-08',unit:'minutes',mode:'countdown',durationMs:60000,accumulatedMs:0,resumedAt:time,state:'running'};
  const result=await service.synchronizeNotifications(data({quit,timer}));
  assert.equal(result.scheduled,63);assert.equal(scheduled[0].content.data.timerId,'timer');
  const urge=scheduled.find(n=>n.content.data.quitKind==='urge'),sos=scheduled.find(n=>n.content.data.quitKind==='sos');
  assert.equal(urge.trigger.date.getTime(),time+900000);assert.equal(urge.content.data.urgeId,'u');
  assert.equal(sos.trigger.date.getTime(),time+600000);
  assert.equal(scheduled.filter(n=>n.content.data.reminderId==='r').length,60);assert.deepEqual(cancelled,[]);
});
test('quit notification cold-start and live taps preserve tracker and urge destinations',async()=>{
  reset();const opened=[];
  last={notification:{request:{content:{data:{owner:'tally-local-v1',trackerId:'q',quitKind:'urge',urgeId:'u'}}}}};
  const unsubscribe=service.subscribeNotificationTaps((...args)=>opened.push(args));
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(opened,[['',undefined,{trackerId:'q',kind:'urge',urgeId:'u'}]]);
  assert.equal(cleared,1);
  listener({notification:{request:{content:{data:{owner:'tally-local-v1',trackerId:'q',quitKind:'pledge'}}}}});
  assert.equal(opened.at(-1)[2].kind,'pledge');unsubscribe();
});
