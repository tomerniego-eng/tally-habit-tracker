import React from 'react';
import { LayoutChangeEvent, ScrollView, View } from 'react-native';
import { HabitLog } from '@/lib/types';
import { dateKey, isReading, parseDate } from '@/lib/calculations';
import { useColors } from '@/hooks/useColors';
import { Card, Chip, T } from '@/components/ui';

export function addDays(key: string, n: number): string {
  const d = parseDate(key);
  return dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12));
}
export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function useWidth() {
  const [w, setW] = React.useState(0);
  return { w, onLayout: (e: LayoutChangeEvent) => setW(Math.floor(e.nativeEvent.layout.width)) };
}

/** Newest numeric reading per day for a measure habit. */
export function measureReadings(logs: HabitLog[], habitId: string): { date: string; value: number }[] {
  const best = new Map<string, HabitLog>();
  for (const l of logs) {
    if (l.habitId !== habitId || l.skipped || !isReading(l)) continue;
    const prev = best.get(l.date);
    if (!prev || l.createdAt >= prev.createdAt) best.set(l.date, l);
  }
  return [...best.values()].map(l => ({ date: l.date, value: l.amount })).sort((a, b) => (a.date < b.date ? -1 : 1));
}
export function dayReading(logs: HabitLog[], habitId: string, date: string): number | null {
  let best: HabitLog | null = null;
  for (const l of logs) {
    if (l.habitId !== habitId || l.date !== date || l.skipped || !isReading(l)) continue;
    if (!best || l.createdAt >= best.createdAt) best = l;
  }
  return best ? best.amount : null;
}

export function Panel({ title, sub, children, right }: { title: string; sub?: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <T v="h3">{title}</T>
          {sub ? <T v="small" muted style={{ fontSize: 12, marginTop: 1 }}>{sub}</T> : null}
        </View>
        {right}
      </View>
      {children}
    </Card>
  );
}

export function Seg<K extends string | number>({ options, value, onChange, color, testPrefix }: { options: { k: K; label: string }[]; value: K; onChange: (k: K) => void; color?: string; testPrefix?: string }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {options.map(o => <View key={String(o.k)} testID={testPrefix ? `${testPrefix}-${o.k}` : undefined}><Chip label={o.label} selected={value === o.k} color={color} onPress={() => onChange(o.k)} /></View>)}
    </ScrollView>
  );
}

type Colors = ReturnType<typeof useColors>;
export const STATUS_LABEL: Record<string, string> = {
  complete: 'Complete', partial: 'Partial', skipped: 'Skipped', missed: 'Missed', pending: 'Pending', over: 'Over limit',
  recorded: 'Reading logged', unlogged: 'No reading', unscheduled: 'Inactive or not scheduled', inactive: 'Inactive',
};
export function statusFill(c: Colors, color: string, status: string): { fill: string; border: string } {
  switch (status) {
    case 'complete': return { fill: color, border: color };
    case 'recorded': return { fill: color, border: color };
    case 'partial': return { fill: color + '77', border: color + '77' };
    case 'over': return { fill: c.destructive + 'AA', border: c.destructive };
    case 'missed': return { fill: c.destructive + '38', border: c.destructive + '55' };
    case 'skipped': return { fill: c.mutedForeground + '55', border: c.mutedForeground + '55' };
    case 'pending': return { fill: 'transparent', border: c.mutedForeground + '88' };
    case 'unlogged': return { fill: 'transparent', border: c.border };
    default: return { fill: c.muted, border: c.muted };
  }
}
export function overallCompletionFill(c: Colors, level: number | null): { fill: string; border: string } {
  if (level === null) return { fill: 'transparent', border: c.mutedForeground + '88' };
  if (level === 0) return { fill: c.destructive, border: c.destructive };
  if (level < 0.25) return { fill: c.warning + '55', border: c.warning };
  if (level < 0.5) return { fill: c.warning, border: c.warning };
  if (level < 0.75) return { fill: c.success + '55', border: c.success };
  if (level < 1) return { fill: c.success + 'B3', border: c.success };
  return { fill: c.success, border: c.success };
}
export function Legend({ items, color }: { items: string[]; color: string }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }} testID="report-legend">
      {items.map(k => {
        const s = statusFill(c, color, k);
        return (
          <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: s.fill, borderWidth: 1, borderColor: s.border }} />
            <T v="small" muted style={{ fontSize: 11.5 }}>{STATUS_LABEL[k] ?? k}</T>
          </View>
        );
      })}
    </View>
  );
}
