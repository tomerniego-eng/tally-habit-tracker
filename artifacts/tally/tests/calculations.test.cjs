const test = require('node:test');
const assert = require('node:assert/strict');
const { join } = require('node:path');
const c = require(join(process.env.TALLY_TEST_BUILD, 'calculations.js'));
const { DEFAULT_SETTINGS } = require(join(process.env.TALLY_TEST_BUILD, 'types.js'));
const { HABIT_TEMPLATES, CATEGORIES, makeTemplateInput } = require(join(process.env.TALLY_TEST_BUILD, 'templates.js'));
const { createSampleData } = require(join(process.env.TALLY_TEST_BUILD, 'sampleData.js'));
const m = require(join(process.env.TALLY_TEST_BUILD, 'mutations.js'));
const habit = (patch = {}) => ({ id: 'h', name: 'Read', icon: '📖', color: '#478C76', type: 'build',
  target: 20, unit: 'pages', period: 'daily', days: [0,1,2,3,4,5,6], increment: 1, timeOfDay: 'Anytime',
  startDate: '2026-10-01', why: '', archived: false, order: 0, sample: false, ...patch });
let seq = 0;
const log = (date, amount, patch = {}) => ({ id: `log-${seq++}`, habitId: 'h', date,
  amount, note: '', skipped: false, createdAt: 0, ...patch });
test('uses Australia/Sydney timezone for tests', () => {
  assert.equal(new Date(2026, 9, 5).getTimezoneOffset(), -660);
});
test('date keys use local day rather than UTC', () => {
  assert.equal(c.dateKey(new Date('2026-10-06T14:00:00Z')), '2026-10-07');
});
test('rejects invalid dates without rolling them forward', () => {
  for (const value of ['2026-02-30', '2026-13-01', '2026-1-1', 'abc']) assert.throws(() => c.parseDate(value));
  assert.equal(c.dateKey(c.parseDate('2024-02-29')), '2024-02-29');
});
test('day boundary defaults to midnight and accepts 3am', () => {
  const now = new Date(2026, 9, 7, 2, 59);
  assert.equal(c.effectiveDate(now), '2026-10-07');
  assert.equal(c.effectiveDate(now, 180), '2026-10-06');
  assert.equal(c.effectiveDate(new Date(2026, 9, 7, 3, 0), 180), '2026-10-07');
});
test('calendar increments across Australian spring DST', () => {
  assert.equal(c.addDays('2026-10-03', 1), '2026-10-04');
  assert.equal(c.addDays('2026-10-04', 1), '2026-10-05');
  assert.equal(c.addDays('2026-10-05', -1), '2026-10-04');
});
test('calendar increments across Australian autumn DST', () => {
  assert.equal(c.addDays('2026-04-04', 1), '2026-04-05');
  assert.equal(c.addDays('2026-04-05', 1), '2026-04-06');
});
test('3am boundary stays correct during spring-forward', () => {
  assert.equal(c.effectiveDate(new Date(2026, 9, 4, 1, 45), 180), '2026-10-03');
  assert.equal(c.effectiveDate(new Date(2026, 9, 4, 3, 0), 180), '2026-10-04');
});
test('3am boundary stays correct during both repeated autumn hours', () => {
  assert.equal(c.effectiveDate(new Date('2026-04-04T15:30:00Z'), 180), '2026-04-04');
  assert.equal(c.effectiveDate(new Date('2026-04-04T16:30:00Z'), 180), '2026-04-04');
});
test('weeks start on Monday by default, including Sundays', () => {
  assert.deepEqual(c.periodBounds('2026-10-04', 'weekly'), { start: '2026-09-28', end: '2026-10-04' });
  assert.deepEqual(c.periodBounds('2026-10-05', 'weekly'), { start: '2026-10-05', end: '2026-10-11' });
});
test('week-start preference changes calendar bounds', () => {
  assert.deepEqual(c.periodBounds('2026-10-04', 'weekly', 0), { start: '2026-10-04', end: '2026-10-10' });
});
test('monthly bounds handle leap years', () => {
  assert.deepEqual(c.periodBounds('2024-02-17', 'monthly'), { start: '2024-02-01', end: '2024-02-29' });
  assert.equal(c.periodBounds('2026-02-17', 'monthly').end, '2026-02-28');
});
test('yearly bounds stay in selected year', () => {
  assert.deepEqual(c.periodBounds('2026-10-07', 'yearly'), { start: '2026-01-01', end: '2026-12-31' });
});
test('increment defaults counted units to 1, time to quarter goal', () => {
  assert.equal(c.defaultIncrement(60, 'minutes'), 15);
  assert.equal(c.defaultIncrement(1, 'hours'), 0.25);
  assert.equal(c.defaultIncrement(20, 'pages'), 1);
});
test('build progress accumulates increments and caps the ring, not the total', () => {
  const p = c.getProgress(habit(), [log('2026-10-07', 15), log('2026-10-07', 15)], '2026-10-07', '2026-10-07');
  assert.equal(p.total, 30); assert.equal(p.ratio, 1); assert.equal(p.successful, true);
});
test('partial and missed periods remain distinct', () => {
  assert.equal(c.getProgress(habit(), [log('2026-10-06', 5)], '2026-10-06', '2026-10-07').status, 'partial');
  assert.equal(c.getProgress(habit(), [], '2026-10-06', '2026-10-07').status, 'missed');
});
test('progress uses period totals and ignores other habits and periods', () => {
  const h = habit({ period: 'weekly', target: 3, startDate: '2026-09-01' });
  const logs = [log('2026-10-05', 1), log('2026-10-06', 1), log('2026-10-04', 100), log('2026-10-06', 10, { habitId: 'other' })];
  assert.equal(c.getProgress(h, logs, '2026-10-07', '2026-10-07').total, 2);
});
test('monthly and yearly goals sum correct periods', () => {
  const logs = [log('2026-09-30', 3), log('2026-10-01', 2), log('2025-10-01', 99)];
  assert.equal(c.getProgress(habit({ period: 'monthly', startDate: '2026-01-01' }), logs, '2026-10-07', '2026-10-07').total, 2);
  assert.equal(c.getProgress(habit({ period: 'yearly', startDate: '2026-01-01' }), logs, '2026-10-07', '2026-10-07').total, 5);
});
test('entries before habit start do not contribute to goal progress', () => {
  assert.equal(c.getProgress(habit({ period: 'monthly' }), [log('2026-09-30', 20)], '2026-10-07', '2026-10-07').total, 0);
});
test('fractional increments avoid floating-point missed completions', () => {
  const p = c.getProgress(habit({ target: .3 }), [log('2026-10-07', .1), log('2026-10-07', .2)], '2026-10-07', '2026-10-07');
  assert.equal(p.total, .3); assert.equal(p.successful, true);
});
test('subtracting changes totals and cannot produce negative progress', () => {
  assert.equal(c.getProgress(habit(), [log('2026-10-07', 10), log('2026-10-07', -4)], '2026-10-07', '2026-10-07').total, 6);
  assert.equal(c.getProgress(habit(), [log('2026-10-07', -4)], '2026-10-07', '2026-10-07').total, 0);
});
test('current limit is pending, not a completed period', () => {
  const h = habit({ type: 'limit', target: 2 });
  const p = c.getProgress(h, [log('2026-10-07', 2)], '2026-10-07', '2026-10-07');
  assert.equal(p.successful, false); assert.equal(p.status, 'pending');
});
test('ended limit succeeds with zero, below, or exactly at the limit', () => {
  const h = habit({ type: 'limit', target: 2 });
  for (const amount of [0,1,2]) assert.equal(c.getProgress(h, [log('2026-10-06', amount)], '2026-10-06', '2026-10-07').successful, true);
});
test('zero-limit habits are valid and succeed only with zero', () => {
  const h = habit({ type: 'limit', target: 0 });
  assert.doesNotThrow(() => c.validateHabit(h));
  assert.equal(c.getProgress(h, [], '2026-10-06', '2026-10-07').successful, true);
  assert.equal(c.getProgress(h, [log('2026-10-06', 1)], '2026-10-06', '2026-10-07').successful, false);
});
test('exceeding a limit is marked over', () => {
  const p = c.getProgress(habit({ type: 'limit', target: 2 }), [log('2026-10-06', 3)], '2026-10-06', '2026-10-07');
  assert.equal(p.status, 'over'); assert.equal(p.successful, false);
});
test('weekly limits wait for week end', () => {
  const h = habit({ type: 'limit', target: 2, period: 'weekly' });
  assert.equal(c.getProgress(h, [], '2026-10-05', '2026-10-11').successful, false);
  assert.equal(c.getProgress(h, [], '2026-10-05', '2026-10-12').successful, true);
  assert.equal(c.getProgress(h, [], '2026-10-11', '2026-10-12').successful, true);
});
test('incomplete current day never breaks the prior streak', () => {
  const h = habit({ startDate: '2026-10-05' });
  const logs = [log('2026-10-05', 20), log('2026-10-06', 20)];
  const stats = c.getStats(h, logs, '2026-10-07');
  assert.equal(stats.currentStreak, 2); assert.equal(stats.bestStreak, 2);
});
test('ended miss resets current streak but preserves best streak', () => {
  const h = habit({ startDate: '2026-10-01' });
  const logs = [log('2026-10-01', 20), log('2026-10-02', 20), log('2026-10-04', 20)];
  const stats = c.getStats(h, logs, '2026-10-05');
  assert.equal(stats.currentStreak, 1); assert.equal(stats.bestStreak, 2); assert.equal(stats.completionRate, .75);
});
test('skips preserve streaks without extending them', () => {
  const h = habit({ startDate: '2026-10-05' });
  const logs = [log('2026-10-05', 20), log('2026-10-06', 0, { skipped: true })];
  const stats = c.getStats(h, logs, '2026-10-07');
  assert.equal(stats.currentStreak, 1); assert.equal(stats.eligiblePeriods, 1);
});
test('skipped weekly periods remain skipped on every day of the week', () => {
  const h = habit({ period: 'weekly', startDate: '2026-09-28', target: 1 });
  const logs = [log('2026-09-28', 1), log('2026-10-06', 0, { skipped: true })];
  assert.equal(c.getProgress(h, logs, '2026-10-09', '2026-10-12').status, 'skipped');
  assert.equal(c.getStats(h, logs, '2026-10-12').currentStreak, 1);
});
test('unscheduled weekends do not break daily streaks', () => {
  const h = habit({ startDate: '2026-10-02', days: [1,2,3,4,5] });
  const stats = c.getStats(h, [log('2026-10-02', 20), log('2026-10-05', 20)], '2026-10-06');
  assert.equal(stats.currentStreak, 2); assert.equal(stats.eligiblePeriods, 2);
});
test('weekly streaks count weeks, not entries', () => {
  const h = habit({ startDate: '2026-09-28', period: 'weekly', target: 3 });
  const logs = [log('2026-09-28', 3), log('2026-10-05', 1), log('2026-10-06', 1), log('2026-10-07', 1)];
  assert.equal(c.getStats(h, logs, '2026-10-07').currentStreak, 2);
});
test('monthly streaks count months', () => {
  const h = habit({ startDate: '2026-08-01', period: 'monthly', target: 1 });
  const logs = [log('2026-08-15', 1), log('2026-09-15', 1)];
  assert.equal(c.getStats(h, logs, '2026-10-07').currentStreak, 2);
});
test('yearly streaks count years', () => {
  const h = habit({ startDate: '2024-01-01', period: 'yearly', target: 1 });
  assert.equal(c.getStats(h, [log('2024-06-01', 1), log('2025-06-01', 1)], '2026-10-07').currentStreak, 2);
});
test('limit streak ignores over-limit current day until it has ended', () => {
  const h = habit({ startDate: '2026-10-05', type: 'limit', target: 2 });
  const logs = [log('2026-10-07', 4)];
  assert.equal(c.getStats(h, logs, '2026-10-07').currentStreak, 2);
  assert.equal(c.getStats(h, logs, '2026-10-08').currentStreak, 0);
});
test('all-time total includes fractional entries and subtract adjustments', () => {
  const stats = c.getStats(habit(), [log('2026-10-01', 20), log('2026-10-01', -3), log('2026-10-02', .5)], '2026-10-07');
  assert.equal(stats.allTimeTotal, 17.5);
});
test('daily summary excludes archived, unscheduled and skipped habits', () => {
  const hs = [habit(), habit({ id: 'archived', archived: true, inactivePeriods: [{ start: '2026-10-07', end: null, reason: 'archive' }] }), habit({ id: 'off', days: [1] }), habit({ id: 'skip' })];
  const result = c.dailyCompletion(hs, [log('2026-10-07',20), log('2026-10-07',0,{habitId:'skip',skipped:true})], '2026-10-07', '2026-10-07');
  assert.deepEqual(result, { completed: 1, total: 1, percent: 100 });
});
test('daily summary does not mark under-limit pending habits complete', () => {
  const hs = [habit({ type: 'limit', target: 2 })];
  assert.equal(c.dailyCompletion(hs, [], '2026-10-07', '2026-10-07').completed, 0);
});
test('empty completion and completion-rate denominators are safe', () => {
  assert.equal(c.dailyCompletion([], [], '2026-10-07', '2026-10-07').percent, 0);
  assert.equal(c.getStats(habit({ startDate: '2026-10-07' }), [], '2026-10-07').completionRate, 0);
});
test('habit validation rejects missing names, bad targets, schedules and increments', () => {
  for (const patch of [{name:''},{target:0},{target:-1},{target:NaN},{increment:0},{unit:''},{days:[]},{days:[7]},{startDate:'2026-02-30'}])
    assert.throws(() => c.validateHabit(habit(patch)));
});
test('template library contains around sixty presets across eight categories', () => {
  assert.ok(HABIT_TEMPLATES.length >= 60); assert.equal(CATEGORIES.length, 8);
  for (const t of HABIT_TEMPLATES) assert.doesNotThrow(() => c.validateHabit(makeTemplateInput(t, '2026-10-07')));
});
test('developer samples have at least 90 days and are separately identifiable', () => {
  const data = createSampleData('2026-10-07', DEFAULT_SETTINGS);
  assert.ok(data.habits.every(h => h.sample));
  const dates = new Set(data.logs.map(l => l.date));
  assert.ok(dates.size >= 90);
  assert.equal([...dates].sort()[0], '2026-06-29');
  assert.ok(data.logs.every(l => l.date < '2026-10-07'));
});

test('historical Monday done, Tuesday missed, Wednesday today incomplete: 1, 0, 0', () => {
  const h = habit({ startDate: '2026-10-05' }), logs = [log('2026-10-05', 20)];
  assert.equal(c.streakAsOf(h, '2026-10-05', logs, '2026-10-07'), 1);
  assert.equal(c.streakAsOf(h, '2026-10-06', logs, '2026-10-07'), 0);
  assert.equal(c.streakAsOf(h, '2026-10-07', logs, '2026-10-07'), 0);
});
test('today incomplete carries the prior streak until the day ends', () => {
  const h = habit({ startDate: '2026-10-05' }), logs = [log('2026-10-05', 20)];
  assert.equal(c.streakAsOf(h, '2026-10-06', logs, '2026-10-06'), 1);
  assert.equal(c.streakAsOf(h, '2026-10-06', logs, '2026-10-07'), 0);
});
test('streak and progress cannot see later logs, notes or skips', () => {
  const h = habit({ period: 'weekly', target: 3, startDate: '2026-09-28' });
  const logs = [log('2026-09-28', 3), log('2026-10-05', 1), log('2026-10-07', 2), log('2026-10-08', 0, { skipped: true })];
  assert.equal(c.streakAsOf(h, '2026-10-06', logs, '2026-10-09'), 1);
  assert.equal(c.streakAsOf(h, '2026-10-07', logs, '2026-10-09'), 2);
  assert.equal(c.streakAsOf(h, '2026-10-08', logs, '2026-10-09'), 1);
  const p = c.getProgress(h, logs, '2026-10-06', '2026-10-09');
  assert.equal(p.total, 1); assert.equal(p.skipped, false);
});
test('weekly unfinished mid-week never breaks, but its ended miss does', () => {
  const h = habit({ period: 'weekly', target: 3, startDate: '2026-09-28' }), logs = [log('2026-09-28', 3)];
  assert.equal(c.streakAsOf(h, '2026-10-07', logs, '2026-10-12'), 1);
  assert.equal(c.streakAsOf(h, '2026-10-11', logs, '2026-10-12'), 0);
  assert.equal(c.streakAsOf(h, '2026-10-11', logs, '2026-10-11'), 1);
});
test('weekly early completion adds exactly one week', () => {
  const h = habit({ period: 'weekly', target: 3, startDate: '2026-09-28' });
  const logs = [log('2026-09-28', 3), log('2026-10-05', 1), log('2026-10-06', 2), log('2026-10-07', 5)];
  assert.equal(c.streakAsOf(h, '2026-10-05', logs, '2026-10-08'), 2);
  assert.equal(c.streakAsOf(h, '2026-10-06', logs, '2026-10-08'), 2);
  assert.equal(c.streakAsOf(h, '2026-10-07', logs, '2026-10-08'), 2);
});
test('historical monthly completion belongs to the whole month', () => {
  const h = habit({ period: 'monthly', target: 2, startDate: '2026-08-01' });
  const logs = [log('2026-08-05', 2), log('2026-09-02', 1), log('2026-09-22', 1)];
  assert.equal(c.streakAsOf(h, '2026-09-10', logs, '2026-10-07'), 2);
  assert.equal(c.streakAsOf(h, '2026-09-22', logs, '2026-10-07'), 2);
  assert.equal(c.streakAsOf(h, '2026-10-07', logs, '2026-10-07'), 2);
});
test('historical yearly completion belongs to the whole year', () => {
  const h = habit({ period: 'yearly', target: 1, startDate: '2024-01-01' });
  const logs = [log('2024-06-01', 1), log('2025-10-01', 1)];
  assert.equal(c.streakAsOf(h, '2025-09-01', logs, '2026-10-07'), 2);
  assert.equal(c.streakAsOf(h, '2025-10-01', logs, '2026-10-07'), 2);
});
test('historical daily limits end on the selected date, today remains pending', () => {
  const h = habit({ type: 'limit', target: 2, startDate: '2026-10-05' });
  const logs = [log('2026-10-06', 3)];
  assert.equal(c.streakAsOf(h, '2026-10-05', logs, '2026-10-07'), 1);
  assert.equal(c.streakAsOf(h, '2026-10-06', logs, '2026-10-07'), 0);
  assert.equal(c.streakAsOf(h, '2026-10-07', logs, '2026-10-07'), 0);
});
test('completed weekly limits cover the whole period after its actual end', () => {
  const h = habit({ type: 'limit', target: 2, period: 'weekly', startDate: '2026-09-28' });
  assert.equal(c.streakAsOf(h, '2026-10-07', [], '2026-10-12'), 2);
  assert.equal(c.streakAsOf(h, '2026-10-11', [], '2026-10-12'), 2);
});
test('unscheduled days and skips are neutral in historical snapshots', () => {
  const h = habit({ startDate: '2026-10-02', days: [1,2,3,4,5] });
  const logs = [log('2026-10-02', 20), log('2026-10-05', 0, { skipped: true }), log('2026-10-06', 20)];
  for (const day of ['2026-10-03', '2026-10-04', '2026-10-05']) assert.equal(c.streakAsOf(h, day, logs, '2026-10-07'), 1);
  assert.equal(c.streakAsOf(h, '2026-10-06', logs, '2026-10-07'), 2);
});
test('pre-start days are invisible and absent from streaks and rate denominator', () => {
  const h = habit({ startDate: '2026-10-05' });
  assert.equal(c.isScheduled(h, '2026-10-04'), false);
  assert.equal(c.streakAsOf(h, '2026-10-04', [log('2026-10-04', 20)], '2026-10-07'), 0);
  assert.equal(c.getStats(h, [], '2026-10-07', DEFAULT_SETTINGS, '2026-10-04').eligiblePeriods, 0);
  assert.equal(c.dailyCompletion([h], [], '2026-10-04', '2026-10-07').total, 0);
});
test('best is the maximum of every date snapshot, including an early week later undone', () => {
  const h = habit({ period: 'weekly', target: 1, startDate: '2026-09-28' });
  const logs = [log('2026-09-28', 1), log('2026-10-05', 1), log('2026-10-06', -1)];
  const stats = c.getStats(h, logs, '2026-10-12');
  assert.equal(stats.currentStreak, 0); assert.equal(stats.bestStreak, 2);
  let maximum = 0;
  for (let day = h.startDate; day <= '2026-10-12'; day = c.addDays(day, 1)) maximum = Math.max(maximum, c.streakAsOf(h, day, logs, '2026-10-12'));
  assert.equal(stats.bestStreak, maximum);
});
test('a later weekly skip does not erase the earlier best snapshot', () => {
  const h = habit({ period: 'weekly', target: 1, startDate: '2026-09-28' });
  const logs = [log('2026-09-28', 1), log('2026-10-05', 1), log('2026-10-06', 0, { skipped: true })];
  assert.equal(c.getStats(h, logs, '2026-10-07').bestStreak, 2);
});
test('rate and all-time-through-date total exclude future and pre-start logs', () => {
  const h = habit({ startDate: '2026-10-05' });
  const logs = [log('2026-10-04', 99), log('2026-10-05', 20), log('2026-10-06', 20)];
  const stats = c.getStats(h, logs, '2026-10-07', DEFAULT_SETTINGS, '2026-10-05');
  assert.equal(stats.allTimeTotal, 20); assert.equal(stats.completionRate, 1); assert.equal(stats.eligiblePeriods, 1);
});
test('archive start inclusive, restore exclusive; historical Today stays visible', () => {
  let h = habit({ startDate: '2026-10-01', inactivePeriods: [] });
  h = m.setArchiveState(h, true, '2026-10-05');
  assert.equal(c.isScheduled(h, '2026-10-04'), true);
  assert.equal(c.isScheduled(h, '2026-10-05'), false);
  h = m.setArchiveState(h, false, '2026-10-07');
  assert.equal(c.isScheduled(h, '2026-10-06'), false);
  assert.equal(c.isScheduled(h, '2026-10-07'), true);
  assert.deepEqual(h.inactivePeriods, [{ start: '2026-10-05', end: '2026-10-07', reason: 'archive' }]);
});
test('archive gap neither breaks nor extends daily streak; restore continues', () => {
  const h = habit({ startDate: '2026-10-01', inactivePeriods: [{ start: '2026-10-03', end: '2026-10-06', reason: 'archive' }] });
  const logs = [log('2026-10-01',20), log('2026-10-02',20), log('2026-10-04',20), log('2026-10-06',20)];
  for (const day of ['2026-10-03','2026-10-04','2026-10-05']) assert.equal(c.streakAsOf(h,day,logs,'2026-10-07'),2);
  assert.equal(c.streakAsOf(h,'2026-10-06',logs,'2026-10-07'),3);
  const stats = c.getStats(h,logs,'2026-10-07');
  assert.equal(stats.eligiblePeriods,3); assert.equal(stats.completionRate,1);
});
test('open archive preserves its prior streak without scoring days since archive', () => {
  const h = habit({ startDate:'2026-10-01',archived:true,inactivePeriods:[{start:'2026-10-02',end:null,reason:'archive'}] });
  const logs=[log('2026-10-01',20)];
  assert.equal(c.streakAsOf(h,'2026-10-07',logs,'2026-10-07'),1);
  assert.equal(c.getStats(h,logs,'2026-10-07').eligiblePeriods,1);
  assert.equal(c.dailyCompletion([h],logs,'2026-10-01','2026-10-07').percent,100);
  assert.equal(c.dailyCompletion([h],logs,'2026-10-07','2026-10-07').total,0);
});
test('repeat archive actions are idempotent and retain multiple ranges', () => {
  let h=habit({inactivePeriods:[]});
  h=m.setArchiveState(h,true,'2026-10-01');
  assert.strictEqual(m.setArchiveState(h,true,'2026-10-02'),h);
  h=m.setArchiveState(h,false,'2026-10-03');
  assert.strictEqual(m.setArchiveState(h,false,'2026-10-03'),h);
  h=m.setArchiveState(h,true,'2026-10-05');
  assert.equal(h.inactivePeriods.length,2);
  assert.throws(()=>m.setArchiveState(h,false,'2026-10-04'));
});
test('archive then restore on same day is an empty inactive range', () => {
  const h=m.setArchiveState(m.setArchiveState(habit({inactivePeriods:[]}),true,'2026-10-07'),false,'2026-10-07');
  assert.equal(c.isScheduled(h,'2026-10-07'),true);
  assert.equal(c.getProgress(h,[],'2026-10-07','2026-10-07').inactive,false);
});
test('vacation uses the same general inactivity logic without an archive flag', () => {
  const h=habit({startDate:'2026-10-05',inactivePeriods:[{start:'2026-10-06',end:'2026-10-08',reason:'vacation'}]});
  assert.equal(c.isScheduled(h,'2026-10-06'),false);
  assert.equal(c.streakAsOf(h,'2026-10-07',[log('2026-10-05',20)],'2026-10-07'),1);
  const archived=m.setArchiveState(h,true,'2026-10-07');
  assert.equal(archived.inactivePeriods[0].reason,'vacation');
});
test('partly paused weeks are neutral rather than shortened failures or limit wins', () => {
  for(const type of ['build','limit']){
    const h=habit({type,target:3,period:'weekly',startDate:'2026-09-28',inactivePeriods:[{start:'2026-10-06',end:'2026-10-08',reason:'archive'}]});
    const logs=type==='build'?[log('2026-09-28',3)]:[];
    assert.equal(c.streakAsOf(h,'2026-10-11',logs,'2026-10-12'),1);
    assert.equal(c.getProgress(h,logs,'2026-10-11','2026-10-12').status,'inactive');
    assert.equal(c.getStats(h,logs,'2026-10-12').eligiblePeriods,1);
  }
});
test('pause boundaries spanning months and years stay neutral', () => {
  const h=habit({period:'monthly',target:1,startDate:'2026-08-01',inactivePeriods:[{start:'2026-09-01',end:'2026-10-01',reason:'vacation'}]});
  const logs=[log('2026-08-02',1),log('2026-10-02',1)];
  assert.equal(c.streakAsOf(h,'2026-10-07',logs,'2026-10-07'),2);
  const year=habit({period:'yearly',target:1,startDate:'2024-01-01',inactivePeriods:[{start:'2025-01-01',end:'2026-01-01',reason:'archive'}]});
  assert.equal(c.streakAsOf(year,'2026-10-07',[log('2024-05-01',1)],'2026-10-07'),1);
});
test('a future archive does not alter the previous historical week snapshot', () => {
  const h=habit({period:'weekly',target:1,startDate:'2026-09-28',inactivePeriods:[{start:'2026-10-08',end:null,reason:'archive'}]});
  const logs=[log('2026-09-28',1),log('2026-10-05',1)];
  assert.equal(c.streakAsOf(h,'2026-10-06',logs,'2026-10-09'),2);
});
test('custom 7 becomes increment; once-only off retains 5', () => {
  const h=habit({increment:5,unit:'minutes'});
  assert.equal(m.prepareAmount(h,[],'2026-10-07',7,true).habit.increment,7);
  assert.equal(m.prepareAmount(h,[],'2026-10-07',7,false).habit.increment,5);
  assert.equal(h.increment,5);
});
test('optional start time validates without changing day-based scoring',()=>{
  const h=habit({startTime:'23:30'});
  c.validateHabit(h);
  c.validateHabit({...h,startTime:null});
  c.validateHabit({...h,startTime:undefined});
  for(const startTime of ['24:00','12:60','9:00','not a time']) assert.throws(()=>c.validateHabit({...h,startTime}));
  assert.deepEqual(c.getProgress(h,[log('2026-10-07',20)],'2026-10-07','2026-10-07'),
    c.getProgress({...h,startTime:undefined},[log('2026-10-07',20)],'2026-10-07','2026-10-07'));
});
test('custom subtract clamps to the selected day without changing quick-add, even with the save flag', () => {
  const h=habit({increment:5});
  const result=m.prepareAmount(h,[log('2026-10-07',3)],'2026-10-07',-7,true);
  assert.equal(result.amount,-3); assert.equal(result.habit.increment,5);
});
test('subtracting four pages corrects 24 to 20 and retains the usual five-page tap', () => {
  const h=habit({target:20,increment:5,unit:'pages'});
  const logs=[log('2026-10-07',24)];
  for(const remember of [undefined,false,true]){
    const result=m.prepareAmount(h,logs,'2026-10-07',-4,remember);
    assert.equal(result.amount,-4);
    assert.strictEqual(result.habit,h);
    assert.equal(c.getProgress(result.habit,[...logs,log('2026-10-07',result.amount)],'2026-10-07','2026-10-07').total,20);
    assert.equal(result.habit.increment,5);
  }
  assert.equal(logs[0].amount,24);
});
test('fractional and empty-day corrections never replace the usual tap amount', () => {
  const h=habit({increment:5});
  assert.equal(m.prepareAmount(h,[log('2026-10-07',1)],'2026-10-07',-.25,true).amount,-.25);
  const empty=m.prepareAmount(h,[],'2026-10-07',-4,true);
  assert.equal(Math.abs(empty.amount),0);
  assert.equal(empty.habit.increment,5);
});
test('subtract respects selected date and does not consume other-day totals', () => {
  const h=habit({period:'weekly'});
  assert.equal(m.prepareAmount(h,[log('2026-10-06',20),log('2026-10-07',2)],'2026-10-07',-7).amount,-2);
});
test('custom fractional tap amounts remain exact and invalid values fail', () => {
  assert.equal(m.prepareAmount(habit(),[],'2026-10-07',.25,true).habit.increment,.25);
  for(const value of [NaN,Infinity,-Infinity,0]) assert.throws(()=>m.prepareAmount(habit(),[],'2026-10-07',value,true));
});
test('v1 upgrade preserves personal/sample habits, logs and preferences and is idempotent', () => {
  const before={habits:[habit(),habit({id:'old',archived:true,sample:true})],logs:[log('2026-10-01',20,{note:'Keep this'})],settings:{...DEFAULT_SETTINGS,dayEndsAt:180}};
  const after=m.upgradeData(before,'2026-10-07');
  assert.deepEqual(after.logs,before.logs); assert.deepEqual(after.settings,before.settings);
  assert.deepEqual(after.habits[0].inactivePeriods,[]);
  assert.equal(after.habits[1].inactivePeriods[0].start,'2026-10-07');
  assert.equal(after.habits[1].sample,true);
  assert.equal(c.isScheduled(after.habits[1],'2026-10-01'),true);
  assert.deepEqual(m.upgradeData(after,'2026-10-08'),after);
});
test('calendar shading reflects completion throughout the same weekly period', () => {
  const h=habit({period:'weekly',target:3,startDate:'2026-10-05'});
  const logs=[log('2026-10-05',1),log('2026-10-07',2)];
  assert.equal(c.dailyCompletion([h],logs,'2026-10-06','2026-10-08').percent,100);
  assert.equal(c.dailyCompletion([h],logs,'2026-10-07','2026-10-08').percent,100);
});
test('weekly, monthly and yearly completion updates earlier cards, calendar and streaks without rewriting logs', () => {
  for (const period of ['weekly','monthly','yearly']) {
    const h=habit({period,target:3,startDate:period === 'yearly' ? '2026-01-01' : '2026-10-05'});
    const logs=[log('2026-10-08',3)];
    const original=JSON.stringify(logs);
    const p=c.getProgress(h,logs,'2026-10-07','2026-10-08');
    assert.equal(p.successful,true,period);
    assert.equal(p.status,'complete',period);
    assert.equal(p.ratio,1,period);
    assert.equal(p.total,0,period);
    assert.equal(c.completionLevel([h],logs,'2026-10-07','2026-10-08'),'complete',period);
    assert.equal(c.streakAsOf(h,'2026-10-07',logs,'2026-10-08'),1,period);
    const stats=c.getStats(h,logs,'2026-10-08',DEFAULT_SETTINGS,'2026-10-07');
    assert.equal(stats.successes,1,period);
    assert.equal(stats.allTimeTotal,0,period);
    assert.equal(JSON.stringify(logs),original,period);
  }
});
test('daily completion stays on the logged day even beside a completed weekly habit', () => {
  const daily=habit({target:3,startDate:'2026-10-05'});
  const weekly={...daily,id:'weekly',period:'weekly'};
  const logs=[log('2026-10-08',3),log('2026-10-08',3,{habitId:'weekly'})];
  assert.equal(c.getProgress(daily,logs,'2026-10-07','2026-10-08').successful,false);
  assert.equal(c.getProgress(daily,logs,'2026-10-08','2026-10-08').successful,true);
  assert.equal(c.streakAsOf(daily,'2026-10-07',logs,'2026-10-08'),0);
  assert.equal(c.dailyCompletion([daily,weekly],logs,'2026-10-07','2026-10-08').percent,50);
});
test('incomplete periods retain selected-date amounts, exclude future dates and other periods, and undo retrospective completion', () => {
  const h=habit({period:'weekly',target:3,startDate:'2026-10-05'});
  const logs=[log('2026-10-07',1),log('2026-10-08',1),log('2026-10-12',3)];
  const p=c.getProgress(h,logs,'2026-10-07','2026-10-08');
  assert.equal(p.total,1);
  assert.equal(p.successful,false);
  assert.equal(c.getProgress(h,[log('2026-10-09',3)],'2026-10-07','2026-10-08').successful,false);
  const completed=[log('2026-10-08',3)];
  assert.equal(c.getProgress(h,completed,'2026-10-07','2026-10-08').successful,true);
  assert.equal(c.getProgress(h,[...completed,log('2026-10-08',-1)],'2026-10-07','2026-10-08').successful,false);
});
test('retrospective completion never overrides start dates, skips or a partly inactive period', () => {
  const h=habit({period:'weekly',target:3,startDate:'2026-10-05'});
  const logs=[log('2026-10-08',3)];
  assert.equal(c.getProgress({...h,startDate:'2026-10-08'},logs,'2026-10-07','2026-10-08').successful,false);
  assert.equal(c.getProgress(h,[...logs,log('2026-10-08',0,{skipped:true})],'2026-10-07','2026-10-08').successful,false);
  const paused={...h,inactivePeriods:[{start:'2026-10-06',end:'2026-10-07',reason:'archive'}]};
  assert.equal(c.getProgress(paused,logs,'2026-10-05','2026-10-08').successful,false);
});
test('weekly limits complete throughout the period only after its actual end, and only within the limit', () => {
  const h=habit({type:'limit',target:2,period:'weekly',startDate:'2026-10-05'});
  assert.equal(c.getProgress(h,[],'2026-10-07','2026-10-08').successful,false);
  assert.equal(c.getProgress(h,[],'2026-10-07','2026-10-11').successful,false);
  assert.equal(c.getProgress(h,[log('2026-10-11',1)],'2026-10-07','2026-10-12').successful,true);
  assert.equal(c.getProgress(h,[log('2026-10-11',3)],'2026-10-07','2026-10-12').successful,false);
});
test('calendar shows partial for progress even before any habit reaches its target', () => {
  const h=habit({startDate:'2026-10-05'});
  assert.equal(c.completionLevel([h],[],'2026-10-06','2026-10-07'),'none');
  assert.equal(c.completionLevel([h],[log('2026-10-06',7)],'2026-10-06','2026-10-07'),'partial');
  assert.equal(c.completionLevel([h],[log('2026-10-06',20)],'2026-10-06','2026-10-07'),'complete');
});
test('calendar shade ignores skipped, pre-start, inactive, and future dates', () => {
  const h=habit({startDate:'2026-10-05',inactivePeriods:[{start:'2026-10-06',end:null,reason:'archive'}]});
  assert.equal(c.completionLevel([h],[log('2026-10-04',20)],'2026-10-04','2026-10-07'),'none');
  assert.equal(c.completionLevel([h],[log('2026-10-06',20)],'2026-10-06','2026-10-07'),'none');
  assert.equal(c.completionLevel([habit()],[log('2026-10-06',20,{skipped:true})],'2026-10-06','2026-10-07'),'none');
  assert.equal(c.completionLevel([habit()],[log('2026-10-08',20)],'2026-10-08','2026-10-07'),'none');
});
test('date strip calendar indices span DST, months and leap years without elapsed-time offsets', () => {
  assert.equal(c.daysBetween('2026-10-03','2026-10-05'),2);
  assert.equal(c.daysBetween('2026-04-04','2026-04-06'),2);
  assert.equal(c.daysBetween('2026-09-01','2026-10-07'),36);
  assert.equal(c.daysBetween('2024-02-28','2024-03-01'),2);
  assert.equal(c.daysBetween('2026-10-07','2026-10-06'),-1);
  assert.equal(c.daysBetween('0100-01-01','0100-01-02'),1);
  assert.equal(c.addDays('0100-01-01',1),'0100-01-02');
});
