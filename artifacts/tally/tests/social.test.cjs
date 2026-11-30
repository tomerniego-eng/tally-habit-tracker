const { test } = require('node:test');
const assert = require('node:assert/strict');
const { join } = require('node:path');
const { buildSocialSharing } = require(join(process.env.TALLY_TEST_BUILD, 'social.js'));
const { DEFAULT_SETTINGS } = require(join(process.env.TALLY_TEST_BUILD, 'types.js'));
const { effectiveDate } = require(join(process.env.TALLY_TEST_BUILD, 'calculations.js'));
const habit = (patch = {}) => ({
  id: 'private-id', name: 'A private habit name', icon: 'book', color: '#478C76', type: 'build',
  target: 1, unit: 'times', period: 'daily', days: [0,1,2,3,4,5,6], increment: 1,
  timeOfDay: 'Anytime', startDate: '2026-10-01', why: 'A private reason',
  archived: false, order: 0, sample: false, ...patch,
});
let seq = 0;
const log = (date, amount = 1, patch = {}) => ({
  id: `l-${seq++}`, habitId: 'private-id', date, amount, note: 'A private log note',
  skipped: false, createdAt: 0, ...patch,
});
test('social summary shares only numeric chosen-habit aggregates, never names, IDs or writing', () => {
  const h = habit(), logs = ['01','02','03'].map(d => log(`2026-10-${d}`));
  const result = buildSocialSharing('summary', [h.id], [h], logs, DEFAULT_SETTINGS, '2026-10-04');
  assert.deepEqual(result, { mode: 'summary', summary: { currentDailyStreak: 3, bestDailyStreak: 3, dailyHabitsShared: 1 }, habits: [] });
  for (const secret of [h.id, h.name, h.why, logs[0].note, logs[0].id]) assert.ok(!JSON.stringify(result).includes(secret));
});
test('nothing is shared without explicit habit IDs, and duplicate/unknown IDs add nothing', () => {
  const h = habit(), logs = [log('2026-10-01')];
  assert.equal(buildSocialSharing('habits', [], [h], logs, DEFAULT_SETTINGS, '2026-10-02').habits.length, 0);
  const selected = buildSocialSharing('habits', [h.id, h.id, 'unknown'], [h], logs, DEFAULT_SETTINGS, '2026-10-02');
  assert.equal(selected.habits.length, 1);
});
test('archived, paused, future and measure trackers never enter social snapshots', () => {
  const hs = [
    habit({ id: 'archived', archived: true }), habit({ id: 'paused', inactivePeriods: [{ start: '2026-10-01', end: null, reason: 'vacation' }] }),
    habit({ id: 'future', startDate: '2026-11-01' }), habit({ id: 'measure', type: 'measure' }),
  ];
  const result = buildSocialSharing('habits', hs.map(h => h.id), hs, [], DEFAULT_SETTINGS, '2026-10-07');
  assert.deepEqual(result.habits, []); assert.equal(result.summary.dailyHabitsShared, 0);
});
test('summary is the longest of chosen daily streaks, not their sum or a fixed seven-day window', () => {
  const hs = [habit({ id: 'a' }), habit({ id: 'b' }), habit({ id: 'unselected' })];
  const logs = [
    ...['05','06','07'].map(d => log(`2026-10-${d}`, 1, { habitId: 'a' })),
    ...['01','02','03','04','05'].map(d => log(`2026-10-${d}`, 1, { habitId: 'b' })),
    ...['01','02','03','04','05','06','07'].map(d => log(`2026-10-${d}`, 1, { habitId: 'unselected' })),
  ];
  const s = buildSocialSharing('summary', ['a', 'b'], hs, logs, DEFAULT_SETTINGS, '2026-10-08').summary;
  assert.deepEqual(s, { currentDailyStreak: 3, bestDailyStreak: 5, dailyHabitsShared: 2 });
});
test('weekly, monthly and yearly streaks keep their units and do not inflate daily streaks', () => {
  const hs = ['weekly','monthly','yearly'].map(period => habit({ id: period, period }));
  const logs = hs.map(h => log('2026-10-06', 1, { habitId: h.id }));
  const s = buildSocialSharing('habits', hs.map(h => h.id), hs, logs, DEFAULT_SETTINGS, '2026-10-07');
  assert.equal(s.summary.dailyHabitsShared, 0);
  assert.deepEqual(s.habits.map(h => h.period), ['weekly','monthly','yearly']);
  assert.ok(s.habits.every(h => h.currentStreak === 1 && h.progress === 1));
});
test('snapshot progress reuses the owner week start, not the viewer calendar', () => {
  const h = habit({ period: 'weekly', target: 3 });
  const logs = [log('2026-10-04'), log('2026-10-05')];
  const snapshot = settings => buildSocialSharing('habits', [h.id], [h], logs, settings, '2026-10-07').habits[0];
  assert.equal(snapshot({ ...DEFAULT_SETTINGS, weekStartsOn: 1 }).progress, 1);
  assert.equal(snapshot({ ...DEFAULT_SETTINGS, weekStartsOn: 0 }).progress, 2);
});
test('limit habits are not awarded a current-day streak before the day closes', () => {
  const h = habit({ type: 'limit', startDate: '2026-10-06' });
  const s = buildSocialSharing('habits', [h.id], [h], [], DEFAULT_SETTINGS, '2026-10-07').habits[0];
  assert.equal(s.type, 'limit'); assert.equal(s.progress, 0); assert.equal(s.currentStreak, 1);
});
test('the chosen day-ends-at boundary is honoured before projection', () => {
  const settings = { ...DEFAULT_SETTINGS, dayEndsAt: 180 };
  const today = effectiveDate(new Date(2026, 9, 8, 1, 0), settings.dayEndsAt);
  assert.equal(today, '2026-10-07');
  const h = habit(), logs = [log('2026-10-07'), log('2026-10-08', 99)];
  assert.equal(buildSocialSharing('habits', [h.id], [h], logs, settings, today).habits[0].progress, 1);
});
test('detailed snapshots contain only allowlisted progress fields, not full habit records', () => {
  const h = habit();
  const s = buildSocialSharing('habits', [h.id], [h], [log('2026-10-07')], DEFAULT_SETTINGS, '2026-10-07').habits[0];
  assert.deepEqual(Object.keys(s).sort(), ['id','name','icon','color','type','period','progress','target','unit','currentStreak','bestStreak'].sort());
  assert.equal(s.progress, 1);
  assert.ok(!JSON.stringify(s).includes(h.why));
});
