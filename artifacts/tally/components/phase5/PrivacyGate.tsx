import React, { useEffect, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useHabits } from '@/contexts/HabitContext';
import { useColors } from '@/hooks/useColors';
import { authenticate, isAuthenticating } from '@/lib/appLock';
import { Button, T } from '@/components/ui';
import { Onboarding } from './Onboarding';

export function PrivacyGate({ children }: { children: React.ReactNode }) {
  const { ready, settings } = useHabits();
  const c = useColors();
  const enabled = ready && settings.appLockEnabled && Platform.OS !== 'web';
  const [unlocked, setUnlocked] = useState(false);
  const [foreground, setForeground] = useState(AppState.currentState !== 'background');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const pending = useRef(false);
  const backgrounded = useRef(false);
  const enabledRef = useRef(enabled); enabledRef.current = enabled;
  const mounted = useRef(true);
  async function unlock() {
    if (pending.current || !enabledRef.current) return;
    pending.current = true; setBusy(true); setMessage(null);
    const result = await authenticate();
    pending.current = false;
    if (!mounted.current) return;
    setBusy(false);
    if (result.success && AppState.currentState !== 'background') setUnlocked(true);
    else setMessage(result.error ?? 'Tally stays locked. Try again when you are ready.');
  }
  useEffect(() => {
    mounted.current = true;
    const sub = AppState.addEventListener('change', state => {
      if (isAuthenticating() && state === 'inactive') return;
      setForeground(state === 'active');
      if (state === 'background') { backgrounded.current = true; setUnlocked(false); }
      if (state === 'active' && backgrounded.current) {
        backgrounded.current = false;
        if (enabledRef.current) void unlock();
      }
    });
    return () => { mounted.current = false; sub.remove(); };
  }, []);
  useEffect(() => {
    setUnlocked(false);
    if (enabled && AppState.currentState !== 'background') void unlock();
  }, [enabled]);
  const blocked = !!enabled && (!unlocked || !foreground);
  const introduction = ready && !settings.onboardingCompleted;
  return <View style={{ flex: 1, backgroundColor: c.background }}>
    <View pointerEvents={blocked || introduction ? 'none' : 'auto'} accessibilityElementsHidden={blocked || introduction} importantForAccessibility={blocked || introduction ? 'no-hide-descendants' : 'auto'} style={{ flex: 1 }}>
      {children}
    </View>
    {introduction ? <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, { backgroundColor: c.background, zIndex: 100 }]}>
      <Onboarding onDone={() => undefined} />
    </View> : null}
    {blocked ? <View accessibilityViewIsModal testID="app-lock-screen" style={[StyleSheet.absoluteFill, { backgroundColor: c.background, alignItems: 'center', justifyContent: 'center', padding: 30, gap: 18, zIndex: 10000 }]}>
      <Feather name="lock" size={36} color={c.primary} />
      <T v="title">Tally is locked</T>
      <T muted style={{ textAlign: 'center' }}>Unlock with your device authentication to continue.</T>
      {message ? <T v="small" color={c.destructive} style={{ textAlign: 'center' }}>{message}</T> : null}
      <Button label={busy ? 'Authenticating…' : 'Unlock Tally'} icon="unlock" disabled={busy} onPress={() => void unlock()} testID="unlock-tally" />
    </View> : null}
  </View>;
}
