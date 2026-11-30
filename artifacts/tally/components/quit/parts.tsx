import React, { useEffect, useState } from 'react';
import { Text, TextInput, View, Switch } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useQuit } from '@/hooks/useQuit';
import { Platform } from 'react-native';
import { Card, Button, T, Tap } from '@/components/ui';
import { useNotifications } from '@/contexts/NotificationContext';
import { nextQuitCounterFormat, normalizeQuitCounterFormat, quitDurationDisplay } from '@/lib/quitPresentation';
import { CounterFormat, QuitTip, QuitTracker } from '@/lib/quitTypes';
import { formatMoney, formatNumber } from '@/lib/formatting';

export type Q = ReturnType<typeof useQuit>;
export function useNow(ms = 1000) {
  const [n, setN] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setN(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return n;
}
export function money(n: number, cur: string) {
  try { return formatMoney(n, cur || 'AUD'); }
  catch { return `${cur} ${formatNumber(n)}`; }
}
export const FORMATS: CounterFormat[] = ['hours', 'days', 'weeks'];
export const nextFormat = (f: CounterFormat): CounterFormat => nextQuitCounterFormat(f);
export const trackerFormat = (t: QuitTracker, q: Q): CounterFormat => normalizeQuitCounterFormat(t.format ?? q.settings.quitDefaultFormat);
export const dayText = (ms: number) => `${Math.floor(ms / 86400000).toLocaleString()} day${Math.floor(ms / 86400000) === 1 ? '' : 's'}`;
export const dateText = (ms: number) => new Date(ms).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });

export function Counter({ tracker, now, format, onCycle, hero }: { tracker: QuitTracker; now: number; format: CounterFormat; onCycle: () => void; hero?: boolean }) {
  const c = useColors();
  const d = quitDurationDisplay(tracker.quitAt, normalizeQuitCounterFormat(format), now);
  const days = `${formatNumber(d.calendarDays)} calendar day${d.calendarDays === 1 ? '' : 's'}`;
  return (
    <Tap onPress={onCycle} testID={`counter-${tracker.id}`} accessibilityRole="button" accessibilityLabel={`${d.spoken}. ${days}. Tap to change format`} style={{ paddingVertical: 6 }}>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.4} style={{ fontSize: hero ? 52 : 44, lineHeight: hero ? 62 : 52, fontFamily: 'Inter_700Bold', letterSpacing: -1, color: c.foreground, fontVariant: ['tabular-nums'] }}>{d.main}</Text>
      <T v="small" muted>{d.label}</T>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ fontSize: 13, lineHeight: 18, fontFamily: 'Inter_500Medium', color: c.mutedForeground }}>{days}</Text>
    </Tap>
  );
}

export function Label({ children, style }: { children: string; style?: object }) { return <T v="label" muted style={[{ marginTop: 22, marginBottom: 10 }, style]}>{children}</T>; }
export function useField() {
  const c = useColors();
  return { height: 50, borderRadius: 16, backgroundColor: c.card, borderWidth: 1, borderColor: c.border, paddingHorizontal: 16, fontSize: 16, fontFamily: 'Inter_500Medium', color: c.foreground } as const;
}
export function Field(p: React.ComponentProps<typeof TextInput>) {
  const c = useColors(); const f = useField();
  return <TextInput placeholderTextColor={c.mutedForeground} {...p} style={[f, p.multiline ? { height: 90, paddingTop: 14, textAlignVertical: 'top' } : null, p.style]} />;
}
export function ToggleRow({ title, sub, value, onChange, testID }: { title: string; sub?: string; value: boolean; onChange: (v: boolean) => void; testID?: string }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ flex: 1 }}><T v="h3">{title}</T>{sub ? <T v="small" muted>{sub}</T> : null}</View>
      <Switch value={value} onValueChange={onChange} testID={testID} trackColor={{ true: c.primary, false: c.muted }} />
    </View>
  );
}
export function Row({ icon, label, onPress, testID, right }: { icon: keyof typeof Feather.glyphMap; label: string; onPress: () => void; testID?: string; right?: string }) {
  const c = useColors();
  return (
    <Tap onPress={onPress} testID={testID} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Feather name={icon} size={19} color={c.foreground} />
      <T v="h3" style={{ flex: 1 }}>{label}</T>
      {right ? <T v="small" muted>{right}</T> : null}
      <Feather name="chevron-right" size={18} color={c.mutedForeground} />
    </Tap>
  );
}

export function TipRow({ tip, rating, onRate }: { tip: QuitTip; rating?: boolean; onRate?: (helped: boolean) => void }) {
  const c = useColors();
  return (
    <Card style={{ gap: 10 }} testID={`tip-${tip.id}`}>
      <T v="body">{tip.text}</T>
      {onRate ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[true, false].map(h => (
            <Tap key={String(h)} onPress={() => onRate(h)} testID={`tip-${h ? 'helped' : 'nothelped'}-${tip.id}`}
              style={{ flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: rating === h ? c.primary : c.secondary }}>
              <Feather name={h ? 'thumbs-up' : 'thumbs-down'} size={14} color={rating === h ? c.primaryForeground : c.mutedForeground} />
              <T v="small" color={rating === h ? c.primaryForeground : c.secondaryForeground}>{h ? 'Helped' : "Didn't help"}</T>
            </Tap>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

export function AlcoholWarning({ type }: { type: string }) {
  const c = useColors();
  if (type !== 'alcohol') return null;
  return (
    <Card style={{ backgroundColor: c.destructive + '1F', borderColor: c.destructive, gap: 4 }} testID="alcohol-warning">
      <T v="h3" color={c.destructive}>Before you stop drinking suddenly</T>
      <T v="small">Stopping heavy, long-term drinking all at once can be medically risky. If that is you, please talk to a doctor before you quit.</T>
    </Card>
  );
}

export function NotifyBox({ why }: { why: string }) {
  const c = useColors(); const { settings } = useQuit();
  const { supported, status, enableNotifications } = useNotifications();
  const [err, setErr] = useState('');
  const on = settings.notifications && status.permission === 'granted';
  async function enable() {
    setErr('');
    try { const ok = await enableNotifications(); if (!ok) setErr(supported ? 'Permission was denied. Allow notifications for Tally in Phone Settings.' : 'Notifications are not available here.'); }
    catch (e) { setErr(e instanceof Error ? e.message : 'Could not enable notifications.'); }
  }
  return (
    <Card style={{ gap: 8, backgroundColor: c.secondary }} testID="notify-box">
      <T v="h3">{on ? 'Notifications are on' : 'Notifications are off'}</T>
      <T v="small" muted>{why} {supported ? 'Reminders are local and stay on this device.' : Platform.OS === 'web' ? 'Reminders only fire in the native iPhone app, not in this browser preview.' : 'Notifications are unavailable on this device.'}</T>
      {!on ? <Button label="Enable notifications" icon="bell" variant="soft" onPress={() => void enable()} testID="enable-notifications" /> : null}
      {err || status.error ? <T v="small" color={c.destructive}>{err || status.error}</T> : null}
    </Card>
  );
}
