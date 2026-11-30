import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';

test('private Friends: mutual invitations, ownership, summary privacy, revoke/reconnect races and blocking', async () => {
  assert.notEqual(process.env.NODE_ENV, 'production', 'Integration fixtures must never run in production.');
  const dir = mkdtempSync(join(tmpdir(), 'tally-social-'));
  const compiled = await build({
    stdin: { contents: `export {createSocialRouter} from './src/routes/social'; export {db,pool,socialProfiles} from '@workspace/db'; export {inArray} from 'drizzle-orm'; export {default as express} from 'express';`, resolveDir: process.cwd(), loader: 'ts' },
    bundle: true, platform: 'node', format: 'cjs', external: ['pg-native'], write: false, logLevel: 'silent',
  });
  const file = join(dir, 'test-server.cjs'); writeFileSync(file, compiled.outputFiles[0].contents);
  const { createSocialRouter, db, pool, socialProfiles, inArray, express } = createRequire(import.meta.url)(file);
  const app = express(); app.use(express.json());
  // Only this ephemeral harness injects test identities. The real server uses Clerk.
  app.use('/api', createSocialRouter(req => req.headers['x-fixture-user']));
  const server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  const origin = `http://127.0.0.1:${server.address().port}/api/social`;
  const a = `fixture_${randomUUID()}`, b = `fixture_${randomUUID()}`, c = `fixture_${randomUUID()}`;
  const call = async (user, data) => {
    const r = await fetch(origin, { method: data ? 'POST' : 'GET',
      headers: { ...(user ? { 'x-fixture-user': user } : {}), 'Content-Type': 'application/json' },
      ...(data ? { body: JSON.stringify(data) } : {}) });
    return { status: r.status, body: await r.json() };
  };
  const summary = { mode:'summary',summary:{currentDailyStreak:3,bestDailyStreak:8,dailyHabitsShared:2},habits:[] };
  try {
    assert.equal((await call(null)).status, 401);
    const ap = (await call(a)).body.profile;
    const bp = (await call(b)).body.profile; await call(c);
    assert.equal((await call(a, { action:'invite',code:ap.friendCode })).status, 400);
    assert.equal((await call(a, { action:'invite',code:bp.friendCode })).status, 200);
    let af = (await call(a)).body.friends.find(f => f.id === b);
    assert.equal(af.status, 'pending'); assert.equal(af.mySharing, null);
    const share = (f, payload = summary) => ({ action:'share',friendId:b,connectionId:f.connectionId,expectedVersion:f.myVersion,sharing:payload });
    assert.equal((await call(a, share(af))).status, 403);
    assert.equal((await call(a, { action:'accept',friendId:b })).status, 403);
    assert.equal((await call(c, { action:'accept',friendId:a })).status, 403);
    assert.equal((await call(b, { action:'accept',friendId:a })).status, 200);
    af = (await call(a)).body.friends.find(f => f.id === b);
    assert.equal(af.sharing, null); assert.equal(af.mySharing, null);
    assert.equal((await call(a, share(af))).status, 200);
    let bf = (await call(b)).body.friends.find(f => f.id === a);
    assert.deepEqual(bf.sharing, summary);
    assert.deepEqual(bf.sharing.habits, []); assert.equal(bf.mySharing, null);
    assert.equal((await call(c)).body.friends.length, 0);
    assert.equal((await call(c, share(af))).status, 403);
    assert.equal((await call(a, share(af))).status, 409, 'Old snapshot must not overwrite a newer revision');
    af = (await call(a)).body.friends.find(f => f.id === b);
    assert.equal((await call(a, share(af, null))).status, 200);
    assert.equal((await call(a, share(af))).status, 409, 'An in-flight old snapshot must not undo Stop sharing');
    assert.equal((await call(b)).body.friends[0].sharing, null);
    assert.equal((await call(a, { action:'cheer',friendId:b,cheer:'well-done' })).status, 200);
    assert.equal((await call(b)).body.cheers.some(x => x.fromId === a), true);
    assert.equal((await call(c, { action:'cheer',friendId:b,cheer:'cheer' })).status, 403);
    const oldGeneration = af.connectionId;
    assert.equal((await call(a, { action:'remove',friendId:b })).status, 200);
    assert.equal((await call(b)).body.friends.length, 0);
    assert.equal((await call(a, { action:'invite',code:bp.friendCode })).status, 200);
    assert.equal((await call(b, { action:'accept',friendId:a })).status, 200);
    af = (await call(a)).body.friends.find(f => f.id === b);
    assert.notEqual(af.connectionId, oldGeneration); assert.equal(af.mySharing, null);
    assert.equal((await call(a, { ...share(af),connectionId:oldGeneration })).status, 409, 'Reconnect cannot restart the old permission');
    assert.equal((await call(a, { action:'block',friendId:b })).status, 200);
    assert.equal((await call(b)).body.friends.length, 0);
    assert.equal((await call(b, { action:'invite',code:ap.friendCode })).status, 403);
    assert.equal((await call(a, { action:'unblock',friendId:b })).status, 200);
    assert.equal((await call(a)).body.friends.length, 0, 'Unblocking must not restore sharing or friendship');
  } finally {
    await db.delete(socialProfiles).where(inArray(socialProfiles.id, [a,b,c]));
    await new Promise(resolve => server.close(resolve));
    await pool.end(); rmSync(dir, { recursive:true,force:true });
  }
});
