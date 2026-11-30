import { Router, type IRouter, type Request } from 'express';
import { getAuth, clerkClient } from '@clerk/express';
import { randomBytes, randomUUID } from 'node:crypto';
import { and, eq, or, inArray, sql, gte, desc } from 'drizzle-orm';
import { db, socialProfiles as profiles, socialConnections as links, socialShares as shares, socialBlocks as blocks, socialCheers as cheers } from '@workspace/db';
import { socialAction, socialPair } from '../lib/socialRules';

class SocialError extends Error { constructor(public status: number, message: string) { super(message); } }
const attempts = new Map<string, number[]>();
function allow(id: string) {
  const now = Date.now(), list = (attempts.get(id) ?? []).filter(t => now - t < 60_000);
  if (list.length >= 60) throw new SocialError(429, 'Please wait a moment before trying again.');
  list.push(now); attempts.set(id, list);
  if (attempts.size > 2000) attempts.delete(attempts.keys().next().value!);
}
async function ensureProfile(id: string) {
  await db.insert(profiles).values({ id, displayName: 'Friend', friendCode: randomBytes(6).toString('hex') }).onConflictDoNothing({ target: profiles.id });
}
async function state(id: string) {
  const [profile] = await db.select().from(profiles).where(eq(profiles.id, id));
  const blocked = await db.select().from(blocks).where(or(eq(blocks.owner, id), eq(blocks.peer, id)));
  const blockedPeers = new Set(blocked.map(b => b.owner === id ? b.peer : b.owner));
  const connections = (await db.select().from(links).where(or(eq(links.inviter, id), eq(links.invited, id))))
    .filter(l => !blockedPeers.has(l.inviter === id ? l.invited : l.inviter));
  const ids = connections.map(l => l.inviter === id ? l.invited : l.inviter);
  const people = ids.length ? await db.select().from(profiles).where(inArray(profiles.id, ids)) : [];
  const snapshots = await db.select().from(shares).where(or(eq(shares.owner, id), eq(shares.peer, id)));
  const received = await db.select().from(cheers).where(eq(cheers.recipient, id)).orderBy(desc(cheers.createdAt)).limit(30);
  return {
    profile,
    friends: connections.map(l => {
      const peer = l.inviter === id ? l.invited : l.inviter, accepted = l.status === 'accepted';
      const mine = snapshots.find(s => s.owner === id && s.peer === peer);
      const theirs = snapshots.find(s => s.owner === peer && s.peer === id);
      return { id: peer, connectionId: l.generation, displayName: people.find(p => p.id === peer)?.displayName ?? 'Friend',
        status: l.status, incoming: l.invited === id, myVersion: l.inviter === id ? l.inviterVersion : l.invitedVersion,
        mySharing: accepted ? mine?.payload ?? null : null, sharing: accepted ? theirs?.payload ?? null : null,
        syncedAt: accepted && theirs?.payload ? theirs.updatedAt.toISOString() : null };
    }),
    cheers: received.filter(c => ids.includes(c.sender)).map(c => ({
      id: c.id, fromId: c.sender, displayName: people.find(p => p.id === c.sender)?.displayName ?? 'Friend',
      kind: c.kind, createdAt: c.createdAt.toISOString(),
    })),
    blockedIds: blocked.filter(b => b.owner === id).map(b => b.peer),
  };
}
// Injection is for isolated integration tests. The mounted production router
// always resolves identity through Clerk, never a caller-supplied user ID.
export function createSocialRouter(identity: (req: Request) => string | null | undefined = req => getAuth(req).userId): IRouter {
const router: IRouter = Router();
router.use('/social', (req, res, next) => {
  if (!identity(req)) { res.status(401).json({ error: 'Sign in to use Friends.' }); return; }
  res.setHeader('Cache-Control', 'no-store'); next();
});
router.get('/social', async (req, res) => {
  try {
    const id = identity(req)!; allow(id); await ensureProfile(id);
    res.json(await state(id));
  } catch (e) {
    res.status(e instanceof SocialError ? e.status : 503).json({ error: e instanceof SocialError ? e.message : 'Friends is unavailable. Your private tracking is unaffected.' });
  }
});
router.post('/social', async (req, res) => {
  try {
    const parsed = socialAction.safeParse(req.body);
    if (!parsed.success) throw new SocialError(400, 'This social action is invalid. Do not send private entries or full habit records.');
    const action = parsed.data, id = identity(req)!;
    allow(id); await ensureProfile(id);
    if (action.action === 'profile') {
      await db.update(profiles).set({ displayName: action.displayName }).where(eq(profiles.id, id));
    } else if (action.action === 'delete-account') {
      // Revoke shared data first, even if the identity provider is temporarily unavailable.
      await db.delete(profiles).where(eq(profiles.id, id));
      try { await clerkClient.users.deleteUser(id); }
      catch { throw new SocialError(502, 'Social data was removed, but account deletion could not finish. Please retry.'); }
      res.json({ profile: { id, displayName: '', friendCode: '' }, friends: [], cheers: [], blockedIds: [] }); return;
    } else {
      let peer: string;
      if (action.action === 'invite') {
        const [target] = await db.select().from(profiles).where(eq(profiles.friendCode, action.code.toLowerCase()));
        if (!target) throw new SocialError(400, 'That invitation is not available. Check the code with your friend.');
        peer = target.id;
      } else peer = action.friendId;
      if (id === peer) throw new SocialError(400, 'Choose a friend, not your own account.');
      const pair = socialPair(id, peer);
      await db.transaction(async tx => {
        // Serialise invite/accept/share/revoke/block races, including absent connection rows.
        await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${pair}, 0))`);
        const [link] = await tx.select().from(links).where(eq(links.pair, pair));
        const blocked = await tx.select().from(blocks).where(or(and(eq(blocks.owner, id), eq(blocks.peer, peer)), and(eq(blocks.owner, peer), eq(blocks.peer, id))));
        if (action.action === 'unblock') {
          await tx.delete(blocks).where(and(eq(blocks.owner, id), eq(blocks.peer, peer))); return;
        }
        if (action.action === 'block') {
          const [person] = await tx.select().from(profiles).where(eq(profiles.id, peer));
          if (!person) throw new SocialError(403, 'This connection is unavailable.');
          await tx.insert(blocks).values({ owner: id, peer }).onConflictDoNothing();
        } else if (blocked.length) throw new SocialError(403, 'This connection is unavailable.');
        if (action.action === 'invite') {
          if (link) throw new SocialError(409, 'You already have a connection or pending invitation.');
          const sent = await tx.select().from(links).where(and(eq(links.inviter, id), eq(links.status, 'pending')));
          if (sent.length >= 50) throw new SocialError(429, 'Please resolve your pending invitations first.');
          await tx.insert(links).values({ pair, inviter: id, invited: peer, status: 'pending' }); return;
        }
        if (['remove', 'decline', 'block'].includes(action.action)) {
          await tx.delete(links).where(eq(links.pair, pair));
          await tx.delete(shares).where(or(and(eq(shares.owner, id), eq(shares.peer, peer)), and(eq(shares.owner, peer), eq(shares.peer, id))));
          await tx.delete(cheers).where(or(and(eq(cheers.sender, id), eq(cheers.recipient, peer)), and(eq(cheers.sender, peer), eq(cheers.recipient, id)))); return;
        }
        if (!link) throw new SocialError(403, 'This connection is unavailable.');
        if (action.action === 'accept') {
          if (link.invited !== id || link.status !== 'pending') throw new SocialError(403, 'Only the recipient can accept a pending invitation.');
          await tx.update(links).set({ status: 'accepted' }).where(eq(links.pair, pair)); return;
        }
        if (link.status !== 'accepted') throw new SocialError(403, 'Accept the invitation before sharing or sending encouragement.');
        if (action.action === 'share') {
          const version = link.inviter === id ? link.inviterVersion : link.invitedVersion;
          if (version !== action.expectedVersion || link.generation !== action.connectionId) throw new SocialError(409, 'Sharing changed. Refresh before updating it.');
          await tx.update(links).set(link.inviter === id ? { inviterVersion: version + 1 } : { invitedVersion: version + 1 }).where(eq(links.pair, pair));
          await tx.insert(shares).values({ owner: id, peer, payload: action.sharing, updatedAt: new Date() })
            .onConflictDoUpdate({ target: [shares.owner, shares.peer], set: { payload: action.sharing, updatedAt: new Date() } });
        } else if (action.action === 'cheer') {
          const recent = await tx.select().from(cheers).where(and(eq(cheers.sender, id), eq(cheers.recipient, peer), gte(cheers.createdAt, new Date(Date.now() - 60_000))));
          if (recent.length >= 3) throw new SocialError(429, 'Give your friend a moment before sending more encouragement.');
          await tx.insert(cheers).values({ id: randomUUID(), sender: id, recipient: peer, kind: action.cheer });
        }
      });
    }
    res.json(await state(id));
  } catch (e) {
    res.status(e instanceof SocialError ? e.status : 503).json({ error: e instanceof SocialError ? e.message : 'Could not update Friends. Your private tracking is unaffected.' });
  }
});
return router;
}
export default createSocialRouter();
