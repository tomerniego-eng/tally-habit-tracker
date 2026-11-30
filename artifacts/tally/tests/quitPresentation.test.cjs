const test=require('node:test');
const assert=require('node:assert/strict');
const {join}=require('node:path');
const build=process.env.TALLY_TEST_BUILD;
test('drag handles choose destinations by pointer in either direction, including variable-height cards',()=>{
  const {quitDragDestination:destination}=require(join(build,'quitPresentation.js'));
  const rows=[{top:150,height:304},{top:468,height:304},{top:786,height:304}];
  assert.equal(destination(490,rows,1),1);
  assert.equal(destination(230,rows,1),0);
  assert.equal(destination(625,rows,0),1);
  assert.equal(destination(980,rows,0),2);
  assert.equal(destination(620,rows,2),1);
  assert.equal(destination(-20,rows,2),0);
  assert.equal(destination(2000,rows,0),2);
  assert.equal(destination(495,[{top:100,height:330},{top:430,height:260},{top:690,height:470}],2),1);
  assert.throws(()=>destination(NaN,rows,0),RangeError);
  assert.throws(()=>destination(200,[],0),RangeError);
});
test('quit card titles preserve real names and provide words for icon-only legacy names',()=>{
  const {quitTrackerTitle}=require(join(build,'quitPresentation.js'));
  assert.equal(quitTrackerTitle({name:'  Evening wine  ',type:'alcohol'}),'Evening wine');
  assert.equal(quitTrackerTitle({name:'🍷',type:'alcohol'}),'Alcohol');
  assert.equal(quitTrackerTitle({name:'🌱',type:'smoking'}),'Smoking');
  assert.equal(quitTrackerTitle({name:'',type:'custom'}),'Quit tracker');
  assert.equal(quitTrackerTitle({name:'コーヒー',type:'caffeine'}),'コーヒー');
  assert.equal(quitTrackerTitle({name:'☕ Coffee',type:'caffeine'}),'☕ Coffee');
});
const {quitTrackingLabel,formatReclaimedTime,elapsedClock}=require(join(build,'quitPresentation.js'));
const {QUIT_TYPES}=require(join(build,'quitTypes.js'));
test('elapsed headings cover every preset without repeating its plain title',()=>{
  const {quitCardHeading}=require(join(build,'quitPresentation.js'));
  const {QUIT_PRESETS}=require(join(build,'quitContent.js'));
  for(const p of QUIT_PRESETS.filter(p=>p.type!=='custom')){
    const heading=quitCardHeading(p);
    assert.ok(heading.endsWith(' for'),p.type);
    assert.ok(!/^Time since quitting/.test(heading),p.type);
    assert.equal(quitCardHeading({...p,name:`  ${p.name.toUpperCase()}  `}),heading);
    assert.equal(quitCardHeading({...p,name:'🌱'}),heading);
  }
  assert.equal(quitCardHeading({type:'online-shopping',name:'Online shopping'}),'No online shopping for');
  assert.equal(quitCardHeading({type:'social-media',name:'Social media'}),'Off social media for');
});
test('custom headings preserve personal labels and handle grammar edge cases',()=>{
  const {quitCardHeading:h}=require(join(build,'quitPresentation.js'));
  for(const name of ['','   ','🌱','!?','Custom'])assert.equal(h({type:'custom',name}),'Time since quitting');
  for(const name of ['Late-night snacks','Stop biting my nails','I want to stop shopping','123','コーヒー','☕ Coffee']){
    assert.equal(h({type:'custom',name}),`“${name}” · time since quitting`);
  }
  assert.equal(h({type:'custom',name:'no online shopping'}),'No online shopping for');
  assert.equal(h({type:'custom',name:'Off social media for'}),'Off social media for');
  assert.equal(h({type:'custom',name:'Smoke-free for for'}),'Smoke-free for');
  assert.equal(h({type:'custom',name:'No snacks for.'}),'No snacks for');
  assert.equal(h({type:'custom',name:'No snacks for for'}),'No snacks for');
  assert.equal(h({type:'custom',name:'  After   dinner  snacks  '}),'“After dinner snacks” · time since quitting');
  assert.equal(h({type:'online-shopping',name:'Amazon purchases'}),'“Amazon purchases” · time since quitting');
  assert.equal(h({type:'unknown',name:'Personal goal'}),'“Personal goal” · time since quitting');
  assert.equal(h({type:'alcohol',name:'Alpha'}),'“Alpha” · time since quitting');
});
const {confettiPieces}=require(join(build,'confetti.js'));

test('every quit preset has a factual label rather than universal sobriety wording',()=>{
  for(const type of QUIT_TYPES){const label=quitTrackingLabel(type);assert.ok(label.length>0);assert.ok(!/sober/i.test(label));}
  assert.equal(quitTrackingLabel('alcohol'),'Alcohol-free');
  assert.equal(quitTrackingLabel('smoking'),'Smoke-free');
  assert.equal(quitTrackingLabel('social-media'),'Off social media');
  assert.equal(quitTrackingLabel('nicotine-pouches'),'Pouch-free');
  assert.equal(quitTrackingLabel('online-shopping'),'No online shopping');
});
test('custom or unknown quit types get a neutral tracking label',()=>{
  assert.equal(quitTrackingLabel('custom'),'Since quitting');
  assert.equal(quitTrackingLabel('unknown'),'Since quitting');
});
test('reclaimed-time formatter distinguishes zero, partial minutes and invalid data',()=>{
  assert.equal(formatReclaimedTime(0),'0 min');
  assert.equal(formatReclaimedTime(.0001),'<1 min');
  for(const value of [NaN,Infinity,-1])assert.equal(formatReclaimedTime(value),'Unavailable');
});
test('reclaimed-time formatter does not round minutes or hours upward',()=>{
  assert.equal(formatReclaimedTime(.5),'30 min');
  assert.equal(formatReclaimedTime(.99),'59 min');
  assert.equal(formatReclaimedTime(1),'1 hr');
  assert.equal(formatReclaimedTime(1.5),'1 hr 30 min');
  assert.equal(formatReclaimedTime(47.99),'47 hrs 59 min');
  assert.equal(formatReclaimedTime(35*56/60),'32 hrs 40 min');
});
test('large reclaimed-time values use readable days and the next useful unit',()=>{
  assert.equal(formatReclaimedTime(48),'2 days');
  assert.equal(formatReclaimedTime(48.5),'2 days 30 min');
  assert.equal(formatReclaimedTime(49.5),'2 days 1 hr');
  assert.equal(formatReclaimedTime(70000),'2,916 days 16 hrs');
});
test('confetti geometry is repeatable, finite and falls beyond the screen',()=>{
  for(const [width,height] of [[375,812],[402,874],[812,375],[1,1]]){
    const pieces=confettiPieces(width,height);
    assert.equal(pieces.length,36);
    assert.deepEqual(pieces,confettiPieces(width,height));
    for(const p of pieces){
      for(const key of ['x','drift','startY','endY','rotation','spin','color'])assert.ok(Number.isFinite(p[key]));
      assert.ok(p.x>=0 && p.x<width);
      assert.ok(p.startY<0 && p.endY>height);
      assert.ok(p.color>=0 && p.color<5);
    }
  }
});
test('invalid confetti screen dimensions fail explicitly',()=>{
  for(const [width,height] of [[0,812],[-1,812],[375,0],[NaN,812],[375,Infinity]])assert.throws(()=>confettiPieces(width,height),RangeError);
});
test('elapsed clock ticks in total hours without wrapping at 24 hours and never goes negative',()=>{
  const start=new Date(2026,9,8,12,0,0).getTime();
  assert.equal(elapsedClock(start,start).clock,'00:00:00');
  assert.equal(elapsedClock(start,start+999).clock,'00:00:00');
  assert.equal(elapsedClock(start,start+1000).clock,'00:00:01');
  assert.equal(elapsedClock(start,start+3661000).clock,'01:01:01');
  assert.equal(elapsedClock(start,start+86399000).clock,'23:59:59');
  assert.equal(elapsedClock(start,start+86400000).clock,'24:00:00');
  assert.equal(elapsedClock(start,start+86461000).clock,'24:01:01');
  assert.equal(elapsedClock(start,start-1000).calendarDays,0);
  assert.equal(elapsedClock(start,start-1000).clock,'00:00:00');
  assert.throws(()=>elapsedClock(NaN,start),RangeError);
});

test('the large counter represents the entire duration in every mode',()=>{
  const {quitDurationDisplay:display,nextQuitCounterFormat:next,normalizeQuitCounterFormat:normal}=require(join(build,'quitPresentation.js'));
  const start=new Date(2026,8,1,12).getTime();
  const now=start+(2*86400+120)*1000;
  assert.equal(display(start,'hours',now).main,'48:02:00');
  assert.equal(display(start,'days',now).main,'2d 00:02:00');
  assert.equal(display(start,'weeks',now).main,'0w 2d 00:02:00');
  assert.equal(display(start,'calendar',now).main,'48:02:00');
  assert.equal(display(start,'hours',now).calendarDays,2);
  assert.equal(display(start,'hours',now).spoken,'48 hours, 2 minutes, 0 seconds');
  assert.equal(display(start,'hours',now+1000).main,'48:02:01');
  const long=start+(15*86400+3661)*1000;
  assert.equal(display(start,'weeks',long).main,'2w 1d 01:01:01');
  assert.equal(display(start,'days',long).main,'15d 01:01:01');
  assert.equal(display(start,'hours',long).main,'361:01:01');
  assert.equal(next('hours'),'days');assert.equal(next('days'),'weeks');assert.equal(next('weeks'),'hours');
  assert.equal(next('calendar'),'days');
  assert.equal(normal('calendar'),'hours');assert.equal(normal(null),'hours');
  for(const mode of ['hours','days','weeks','calendar']){
    const future=display(start,mode,start-1000);
    assert.equal(future.calendarDays,0);
    assert.match(future.main,/00:00:00$/);
  }
  assert.throws(()=>display(NaN,'hours',now),RangeError);
});

test('physical duration formats handle DST, leap days and decades independently of calendar days',()=>{
  const {quitDurationDisplay:display}=require(join(build,'quitPresentation.js'));
  const spring=new Date(2026,9,3,12).getTime(),springEnd=new Date(2026,9,5,12).getTime();
  assert.equal(display(spring,'hours',springEnd).main,'47:00:00');
  assert.equal(display(spring,'days',springEnd).main,'1d 23:00:00');
  assert.equal(display(spring,'hours',springEnd).calendarDays,2);
  const fall=new Date(2026,3,4,12).getTime(),fallEnd=new Date(2026,3,6,12).getTime();
  assert.equal(display(fall,'hours',fallEnd).main,'49:00:00');
  assert.equal(display(fall,'days',fallEnd).main,'2d 01:00:00');
  assert.equal(display(fall,'hours',fallEnd).calendarDays,2);
  const leap=new Date('2020-01-01T00:00:00Z').getTime(),year=new Date('2021-01-01T00:00:00Z').getTime();
  assert.equal(display(leap,'hours',year).main,'8,784:00:00');
  assert.equal(display(leap,'days',year).main,'366d 00:00:00');
  assert.equal(display(leap,'weeks',year).main,'52w 2d 00:00:00');
  const decades=new Date('1970-01-01T00:00:00Z').getTime(),later=new Date('2026-01-01T00:00:00Z').getTime();
  const expected=Math.floor((later-decades)/3600000).toLocaleString('en-AU')+':00:00';
  assert.equal(display(decades,'hours',later).main,expected);
});
test('clock uses physical seconds while calendar day counts still respect daylight saving',()=>{
  const start=new Date(2026,9,3,12,0).getTime();
  const tomorrow=new Date(2026,9,4,12,0).getTime();
  assert.equal(elapsedClock(start,tomorrow).calendarDays,1);
  assert.equal(elapsedClock(start,tomorrow).clock,'23:00:00');
  const beforeEpoch=new Date(1960,1,29,9,30).getTime();
  assert.equal(elapsedClock(beforeEpoch,beforeEpoch+1000).clock,'00:00:01');
});
