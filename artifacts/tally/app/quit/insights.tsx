import React, { useState } from 'react';
import { View } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { useQuit } from '@/hooks/useQuit';
import { Card, Chip, DAY_NAMES, ScreenHeader, T, useBottom } from '@/components/ui';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { Label } from '@/components/quit/parts';
import { urgeInsights } from '@/lib/quit';

function Bar({ label, count, max, color }: { label: string; count: number; max: number; color: string }) {
  const c = useColors();
  return (
    <View style={{ gap: 4 }} accessible accessibilityLabel={`${label}: ${count}`}>
      <View style={{ flexDirection: 'row' }}><T v="small" style={{ flex: 1 }} numberOfLines={1}>{label}</T><T v="small" muted>{count}</T></View>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: c.muted }}><View style={{ height: 8, borderRadius: 4, width: `${max && count ? Math.max(4, (count / max) * 100) : 0}%`, backgroundColor: color }} /></View>
    </View>
  );
}

export default function Insights() {
  const c = useColors(); const q = useQuit(); const bottom = useBottom();
  const [tid, setTid] = useState<string | null>(null);
  const ins = urgeInsights(q.urges, tid, q.settings, q.tipRatings);
  const maxT = Math.max(0, ...ins.triggerCounts.map(x => x.count));
  const maxW = Math.max(0, ...ins.weekly.map(x => x.count));
  const maxH = Math.max(1, ...ins.heatmap.flat());
  const active = q.trackers;
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title="Insights" />
      <KeyboardAwareScrollViewCompat contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: bottom + 40, gap: 12 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Chip label="All" selected={tid === null} onPress={() => setTid(null)} />
          {active.map(t => <Chip key={t.id} label={`${t.icon} ${t.name}`} selected={tid === t.id} color={t.color} onPress={() => setTid(t.id)} />)}
        </View>
        {ins.total === 0 ? (
          <Card style={{ alignItems: 'center', gap: 6, paddingVertical: 28 }} testID="insights-empty">
            <T v="h3">No urges logged yet</T>
            <T v="small" muted style={{ textAlign: 'center' }}>Patterns appear here once you log a few urges. Nothing is invented in the meantime.</T>
          </Card>
        ) : (
          <>
            <Card style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1 }}><T v="label" muted>Urges</T><T v="title">{ins.total}</T></View>
              <View style={{ flex: 1 }}><T v="label" muted>Resisted</T><T v="title">{Math.round(ins.resistedPercent)}%</T></View>
            </Card>
            <Label style={{ marginTop: 10 }}>Most common triggers</Label>
            <Card style={{ gap: 10 }}>
              {ins.triggerCounts.length === 0 ? <T v="small" muted>No triggers tagged yet.</T> : ins.triggerCounts.slice(0, 8).map(x => <Bar key={x.label} label={x.label} count={x.count} max={maxT} color={c.primary} />)}
            </Card>
            <Label style={{ marginTop: 10 }}>When they happen</Label>
            <T v="small" muted>Days follow your “Day ends at” setting. Hours use your local clock.</T>
            <Card style={{ gap: 3 }} accessible accessibilityLabel={`Heatmap of urges by day of week and hour. ${ins.total} urges in total.`}>
              {ins.heatmap.map((row, d) => (
                <View key={d} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                  <T v="small" muted style={{ width: 30, fontSize: 11 }}>{DAY_NAMES[d].slice(0, 3)}</T>
                  {row.map((n, h) => <View key={h} style={{ flex: 1, height: 16, borderRadius: 3, backgroundColor: n ? c.primary : c.muted, opacity: n ? 0.25 + 0.75 * (n / maxH) : 0.5 }} />)}
                </View>
              ))}
              <View style={{ flexDirection: 'row', marginLeft: 32, marginTop: 4 }}>
                {['12a', '3a', '6a', '9a', '12p', '3p', '6p', '9p'].map(l => <T key={l} v="small" muted style={{ flex: 1, fontSize: 11 }}>{l}</T>)}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
                <T v="small" muted style={{ fontSize: 11 }}>Low (1)</T>
                {[0.25, 0.45, 0.7, 1].map(o => <View key={o} style={{ width: 22, height: 12, borderRadius: 3, backgroundColor: c.primary, opacity: o }} />)}
                <T v="small" muted style={{ fontSize: 11 }}>High ({maxH})</T>
              </View>
            </Card>
            <Label style={{ marginTop: 10 }}>Urges per week</Label>
            <Card style={{ gap: 10 }}>
              {ins.weekly.length === 0 ? <T v="small" muted>Not enough data yet.</T> : ins.weekly.slice(-12).map(w => <Bar key={w.date} label={`Week of ${w.date}`} count={w.count} max={maxW} color={c.accentForeground} />)}
            </Card>
            <Label style={{ marginTop: 10 }}>Tips that helped most</Label>
            <Card style={{ gap: 10 }}>
              {ins.helpfulTips.length === 0 ? <T v="small" muted>After an urge, mark tips as helped and they show up here.</T> : ins.helpfulTips.slice(0, 5).map(h => <Bar key={h.tipId} label={q.tips.find(t => t.id === h.tipId)?.text ?? 'Removed tip'} count={h.count} max={ins.helpfulTips[0].count} color={c.primary} />)}
            </Card>
          </>
        )}
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}
