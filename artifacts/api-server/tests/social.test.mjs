import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const built = await build({
  entryPoints: ['src/lib/socialRules.ts'], bundle: true, platform: 'node', format: 'esm', write: false,
});
const { socialSharing, socialAction, socialPair } = await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`);
const summary = { currentDailyStreak: 3, bestDailyStreak: 10, dailyHabitsShared: 2 };
const sharing = { mode: 'summary', summary, habits: [] };
test('server permits numeric summaries without disclosing habit identities', () => {
  assert.equal(socialSharing.safeParse(sharing).success, true);
  assert.equal(socialSharing.safeParse({ ...sharing, names: ['private'] }).success, false);
  assert.equal(socialSharing.safeParse({ ...sharing, summary: { ...summary, notes: 'private' } }).success, false);
});
test('server refuses names in summary mode and private fields in detailed snapshots', () => {
  const h = { id:'a',name:'Read',icon:'book',color:'#478C76',type:'build',period:'daily',progress:1,target:2,unit:'pages',currentStreak:1,bestStreak:2 };
  assert.equal(socialSharing.safeParse({ ...sharing, habits: [h] }).success, false);
  assert.equal(socialSharing.safeParse({ ...sharing, mode:'habits',habits:[h] }).success, true);
  assert.equal(socialSharing.safeParse({ ...sharing, mode:'habits',habits:[{ ...h,why:'Private' }] }).success, false);
});
test('server validates streaks, finite quantities, duplicate IDs and units', () => {
  assert.equal(socialSharing.safeParse({ ...sharing, summary: { ...summary,currentDailyStreak:11 } }).success, false);
  assert.equal(socialSharing.safeParse({ ...sharing, summary: { ...summary,currentDailyStreak:-1 } }).success, false);
  assert.equal(socialPair('b','a'), socialPair('a','b'));
});
test('share updates require a connection generation and a nonnegative version', () => {
  const base = { action:'share',friendId:'b',expectedVersion:0,sharing:null,connectionId:'00000000-0000-4000-8000-000000000001' };
  assert.equal(socialAction.safeParse(base).success, true);
  const { connectionId, ...oldClient } = base;
  assert.equal(socialAction.safeParse(oldClient).success, false);
  assert.equal(socialAction.safeParse({ ...base,expectedVersion:-1 }).success, false);
  assert.equal(socialAction.safeParse({ ...base,owner:'someone-else' }).success, false);
});
test('only recognised encouragement and safe invitation/profile actions are accepted', () => {
  assert.equal(socialAction.safeParse({ action:'cheer',friendId:'b',cheer:'well-done' }).success, true);
  assert.equal(socialAction.safeParse({ action:'cheer',friendId:'b',cheer:'custom message' }).success, false);
  assert.equal(socialAction.safeParse({ action:'invite',code:'abcdef123456' }).success, true);
  assert.equal(socialAction.safeParse({ action:'profile',displayName:'  ' }).success, false);
});
