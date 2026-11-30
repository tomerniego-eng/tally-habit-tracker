import React from 'react';
import { View } from 'react-native';
import type { SocialSharing } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { T, fmt } from '@/components/ui';

const UNIT = { daily: ['day', 'days'], weekly: ['week', 'weeks'], monthly: ['month', 'months'], yearly: ['year', 'years'] } as const;
export const streakText = (n: number, period: keyof typeof UNIT) => `${n} ${UNIT[period][n === 1 ? 0 : 1]}`;

export function ago(iso: string | null | undefined): string {
  if (!iso) return 'never';
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms)) return 'unknown';
  const m = Math.max(0, Math.round(ms / 60000));
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return new Date(iso).toLocaleDateString();
}

export function SummaryLine({ sharing }: { sharing: SocialSharing }) {
  const c = useColors();
  const s = sharing.summary;
  if (s.dailyHabitsShared === 0) {
    return <T v="small" muted>Only weekly, monthly or yearly habits are chosen, so there is no day streak to show.</T>;
  }
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      {[['Current daily streak', streakText(s.currentDailyStreak, 'daily')], ['Personal best', streakText(s.bestDailyStreak, 'daily')]].map(([l, v]) => (
        <View key={l} style={{ flex: 1, padding: 12, borderRadius: 16, backgroundColor: c.secondary }}>
          <T v="small" muted>{l}</T><T v="h3">{v}</T>
        </View>
      ))}
    </View>
  );
}

export function SnapshotView({ sharing }: { sharing: SocialSharing }) {
  const c = useColors();
  return (
    <View style={{ gap: 10 }}>
      <SummaryLine sharing={sharing} />
      {sharing.summary.dailyHabitsShared > 0 ? <T v="small" muted>Across {sharing.summary.dailyHabitsShared} chosen daily habit{sharing.summary.dailyHabitsShared === 1 ? '' : 's'}. Not one combined perfect-day streak.</T> : null}
      {sharing.mode === 'habits' ? sharing.habits.map(h => (
        <View key={h.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: c.border }}>
          <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: h.color + '33', alignItems: 'center', justifyContent: 'center' }}><T v="h3">{h.icon}</T></View>
          <View style={{ flex: 1 }}>
            <T v="h3" numberOfLines={1} translate={false}>{h.name}</T>
            <T v="small" muted>{h.type === 'limit' ? 'Limit' : 'Goal'} {fmt(h.progress)} / {fmt(h.target)} {h.unit} this {h.period === 'daily' ? 'day' : h.period.replace('ly', '')}</T>
            <T v="small" muted>Streak {streakText(h.currentStreak, h.period)}, best {streakText(h.bestStreak, h.period)}</T>
          </View>
        </View>
      )) : null}
    </View>
  );
}
