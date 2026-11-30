import React, { useEffect, useState } from 'react';
import { Text, TextInput, View, Switch } from './_native';
import { Feather } from './_stubs';
import { useColors } from './_theme';
import { useQuit } from './_stubs';
import { Platform } from './_native';
import { Card, Button, T, Tap } from './_ui';
import { formatCounter } from './_quit';
import { CounterFormat, QuitTip, QuitTracker } from './_quitTypes';

export type Q = ReturnType<typeof useQuit>;
export {QuoteCard,useDailyQuote} from './_quotes';
export function useNow(ms = 1000) {
  const [n, setN] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setN(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return n;
}
export function money(n: number, cur: string) {
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: cur || 'AUD', maximumFractionDigits: Math.abs(n) >= 1000 ? 0 : 2 }).format(n); }
  catch { return `${cur} ${Math.round(n).toLocaleString()}`; }
}
export const FORMATS: CounterFormat[] = ['calendar', 'days', 'hours'];
export const nextFormat = (f: CounterFormat): CounterFormat => FORMATS[(FORMATS.indexOf(f) + 1) % 3];
export const trackerFormat = (t: QuitTracker, q: Q): CounterFormat => t.format ?? q.settings.quitDefaultFormat ?? 'calendar';
export const dayText = (ms: number) => `${Math.floor(ms / 86400000).toLocaleString()} day${Math.floor(ms / 86400000) === 1 ? '' : 's'}`;
export const dateText = (ms: number) => new Date(ms).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

export function Counter({ tracker, now, format, onCycle, hero }: { tracker: QuitTracker; now: number; format: CounterFormat; onCycle: () => void; hero?: boolean }) {
  const c = useColors();
  const f = formatCounter(tracker.quitAt, format, now);
  return (
    <Tap onPress={onCycle} testID={`counter-${tracker.id}`} accessibilityRole="button" accessibilityLabel={`${f.main}. ${f.detail}. Tap to change format`} style={{ paddingVertical: 6 }}>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ fontSize: hero ? 44 : 36, lineHeight: hero ? 54 : 44, fontFamily: 'Inter_700Bold', letterSpacing: -1, color: c.foreground }}>{f.main}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ fontSize: 14, lineHeight: 20, fontFamily: 'Inter_500Medium', color: c.mutedForeground, fontVariant: ['tabular-nums'] }}>{f.detail || ' '}</Text>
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

