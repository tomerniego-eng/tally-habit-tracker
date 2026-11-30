import React, { createContext, memo, useContext, useEffect, useState } from 'react';
import { ClerkProvider, useAuth } from '@clerk/expo';
import { tokenCache } from '@clerk/expo/token-cache';
import { FriendsData, useFriendsData } from './useFriendsData';
import { useSharingSync } from './useSharingSync';

export interface Runtime { data: FriendsData; sync: ReturnType<typeof useSharingSync> }
const Ctx = createContext<Runtime | null>(null);
/** The one shared social runtime, or null when signed out, still loading or unconfigured. */
export const useSocial = () => useContext(Ctx);

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;
const proxyUrl = process.env.EXPO_PUBLIC_CLERK_PROXY_URL || undefined;
export const accountsConfigured = !!publishableKey;

// Single instance per signed-in user. It publishes into the bridge's state, so the
// private app tree is never re-mounted or gated when the account state changes.
const Worker = memo(function Worker({ publish }: { publish: (r: Runtime | null) => void }) {
  const data = useFriendsData();
  const sync = useSharingSync(data);
  useEffect(() => { publish({ data, sync }); });
  useEffect(() => () => publish(null), [publish]);
  return null;
});

function Bridge({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const [runtime, setRuntime] = useState<Runtime | null>(null);
  const active = !!isLoaded && !!isSignedIn && !!userId;
  return (
    <Ctx.Provider value={active && runtime?.data.userId === userId ? runtime : null}>
      {active ? <Worker key={userId} publish={setRuntime} /> : null}
      {children}
    </Ctx.Provider>
  );
}

/** Optional accounts: core children always render, with or without Clerk, network or sign-in. */
export function SocialRuntime({ children }: { children: React.ReactNode }) {
  if (!publishableKey) return <>{children}</>;
  return <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache} proxyUrl={proxyUrl}><Bridge>{children}</Bridge></ClerkProvider>;
}
