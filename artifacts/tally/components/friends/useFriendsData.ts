import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@clerk/expo';
import { useQueryClient } from '@tanstack/react-query';
import { SocialAction, SocialSharing, SocialState, getGetSocialStateQueryKey, useGetSocialState, useSocialAction } from '@workspace/api-client-react';

export class ConflictError extends Error {
  constructor() { super('Your sharing choices changed somewhere else. The latest version is loaded. Review it, then save again.'); }
}
export class StaleError extends Error { constructor() { super('The account changed, so this request was cancelled.'); } }
export const isStatus = (e: unknown, status: number) => typeof e === 'object' && e !== null && (e as { status?: number }).status === status;

/**
 * Authenticated social data. Every request goes through the generated hooks; the
 * bearer header lives in one stable object refreshed from Clerk before each call.
 * Mutations are serialised and carry a stamp so an old queued snapshot is dropped
 * once the friend was stopped, removed, blocked, or the user signed out.
 */
export function useFriendsData() {
  const { getToken, isSignedIn, userId } = useAuth();
  const qc = useQueryClient();
  const headers = useRef<Record<string, string>>({}).current;
  const [tokenReady, setTokenReady] = useState(false);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [conflicts, setConflicts] = useState<string[]>([]);
  const key = [...getGetSocialStateQueryKey(), userId ?? 'anon'] as const;
  const keyRef = useRef(key); keyRef.current = key;
  const epoch = useRef(0);
  const gens = useRef<Record<string, number>>({});
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const stateRef = useRef<SocialState | undefined>(undefined);

  // Bumped on sign-out, account change and unmount: every queued job re-checks it.
  useEffect(() => () => { epoch.current += 1; gens.current = {}; }, []);
  const fresh = useCallback(async (e: number) => {
    if (e !== epoch.current) throw new StaleError();
    const t = await getToken();
    if (e !== epoch.current) throw new StaleError();
    if (!t) throw new Error('Your session has ended. Please sign in again.');
    headers.Authorization = `Bearer ${t}`;
  }, [getToken, headers]);

  useEffect(() => {
    let live = true;
    setTokenReady(false);
    if (!isSignedIn) return;
    fresh(epoch.current).then(() => { if (live) { setTokenReady(true); setTokenError(null); } })
      .catch(e => { if (live) setTokenError(e instanceof Error ? e.message : 'Could not start your session.'); });
    return () => { live = false; };
  }, [isSignedIn, userId, fresh]);

  const query = useGetSocialState({
    query: { queryKey: key, enabled: tokenReady && !!userId, retry: false, staleTime: Infinity, refetchOnWindowFocus: false, refetchOnReconnect: false },
    request: { headers },
  });
  const mutation = useSocialAction({ request: { headers } });
  const mutateRef = useRef(mutation.mutateAsync); mutateRef.current = mutation.mutateAsync;
  const refetchRef = useRef(query.refetch); refetchRef.current = query.refetch;
  stateRef.current = query.data;

  const enqueue = useCallback(<T,>(job: () => Promise<T>): Promise<T> => {
    const run = queue.current.then(job);
    queue.current = run.catch(() => undefined);
    return run;
  }, []);

  const refresh = useCallback(() => { const e = epoch.current; return enqueue(async () => {
    await fresh(e);
    const r = await refetchRef.current();
    if (e !== epoch.current) throw new StaleError();
    if (r.error) throw r.error;
    return r.data;
  }); }, [enqueue, fresh]);

  const act = useCallback((data: SocialAction) => { const e = epoch.current, k = keyRef.current; return enqueue(async () => {
    await fresh(e);
    const res = await mutateRef.current({ data });
    if (e !== epoch.current) throw new StaleError();
    stateRef.current = res;
    qc.setQueryData(k, res);
    return res;
  }); }, [enqueue, fresh, qc]);

  /** Call before stopping, removing, blocking or declining so older queued snapshots are dropped. */
  const revoke = useCallback((friendId: string) => { gens.current[friendId] = (gens.current[friendId] ?? 0) + 1; }, []);
  const revokeAll = useCallback(() => { epoch.current += 1; gens.current = {}; }, []);

  const share = useCallback((friendId: string, connectionId: string, sharing: SocialSharing | null): Promise<SocialState | null> => {
    const e = epoch.current, g = gens.current[friendId] ?? 0, k = keyRef.current;
    const stale = () => e !== epoch.current || g !== (gens.current[friendId] ?? 0);
    return enqueue(async () => {
      if (e !== epoch.current || g !== (gens.current[friendId] ?? 0)) return null;
      const friend = stateRef.current?.friends.find(f => f.id === friendId);
      if (!friend || friend.status !== 'accepted' || friend.connectionId !== connectionId) return null;
      await fresh(e);
      if (stale()) return null;
      try {
        const res = await mutateRef.current({ data: { action: 'share', friendId, expectedVersion: friend.myVersion, connectionId: friend.connectionId, sharing } });
        if (e !== epoch.current) return null;
        stateRef.current = res;
        qc.setQueryData(k, res);
        setConflicts(c => c.filter(x => x !== friendId));
        return res;
      } catch (err) {
        if (err instanceof StaleError) return null;
        if (e === epoch.current && isStatus(err, 409)) {
          setConflicts(c => (c.includes(friendId) ? c : [...c, friendId]));
          try { await refetchRef.current(); } catch { /* keep the conflict visible */ }
          throw new ConflictError();
        }
        throw err;
      }
    });
  }, [enqueue, fresh, qc]);

  const clearConflict = useCallback((id: string) => setConflicts(c => c.filter(x => x !== id)), []);
  const wipe = useCallback(() => { revokeAll(); qc.removeQueries({ queryKey: getGetSocialStateQueryKey() }); }, [qc, revokeAll]);

  return { userId, state: query.data, loading: !query.data && (query.isLoading || (!tokenReady && !tokenError)),
    error: tokenError ?? (query.error instanceof Error ? query.error : null)?.message ?? null, unauthorized: isStatus(query.error, 401),
    fetching: query.isFetching, refresh, act, share, revoke, revokeAll, conflicts, clearConflict, wipe };
}
export type FriendsData = ReturnType<typeof useFriendsData>;
