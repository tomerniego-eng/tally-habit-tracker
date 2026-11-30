import React from 'react';
import { View } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { T, Tap } from '@/components/ui';

export type TimelineItem = {
  key: string; title: string; meta?: string; metaColor?: string; body?: string;
  state?: 'done' | 'current' | 'upcoming'; number?: number; children?: React.ReactNode;
  onPress?: () => void; accessibilityLabel?: string; testID?: string;
};

/** Vertical line and dots. Content cells may hold interactive children, so the dot rail is never a button. */
export function StepTimeline({ items, color }: { items: TimelineItem[]; color: string }) {
  const c = useColors();
  return (
    <View>
      {items.map((it, i) => {
        const st = it.state ?? 'current'; const last = i === items.length - 1;
        const size = it.number ? 24 : 16;
        const inner = (
          <View style={{ gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
              <T v="h3" style={{ flex: 1, opacity: st === 'upcoming' ? 0.7 : 1 }}>{it.title}</T>
              {it.meta ? <T v="small" color={it.metaColor ?? c.mutedForeground}>{it.meta}</T> : null}
            </View>
            {it.body ? <T v="body" muted={st !== 'current'}>{it.body}</T> : null}
          </View>
        );
        return (
          <View key={it.key} style={{ flexDirection: 'row', gap: 12 }} testID={it.testID}>
            <View style={{ width: 24, alignItems: 'center' }}>
              <View style={{ width: size, height: size, borderRadius: size / 2, marginTop: 3, alignItems: 'center', justifyContent: 'center', backgroundColor: st === 'done' ? color : st === 'current' ? c.card : c.muted, borderWidth: st === 'upcoming' ? 0 : 3, borderColor: color }}>
                {it.number ? <T v="small" color={st === 'done' ? c.primaryForeground : c.foreground} style={{ fontSize: 12 }}>{it.number}</T> : null}
              </View>
              {!last ? <View style={{ flex: 1, width: 2, backgroundColor: st === 'upcoming' ? c.border : color, opacity: st === 'upcoming' ? 1 : 0.5, marginTop: 2 }} /> : null}
            </View>
            <View style={{ flex: 1, paddingBottom: last ? 0 : 18, gap: 8 }}>
              {it.onPress ? <Tap onPress={it.onPress} accessibilityRole="button" accessibilityLabel={it.accessibilityLabel ?? it.title} style={{ minHeight: 40, justifyContent: 'center' }}>{inner}</Tap> : inner}
              {it.children}
            </View>
          </View>
        );
      })}
    </View>
  );
}
