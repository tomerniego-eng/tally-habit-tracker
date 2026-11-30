import React from 'react';
import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { Card, T, Tap } from '@/components/ui';
import { TrackerMenuTrigger } from '@/components/quit/TrackerMenu';
import { Counter, money, nextFormat, trackerFormat } from '@/components/quit/parts';
import { formatReclaimedTime, quitTrackerTitle, quitCardHeading } from '@/lib/quitPresentation';
import { milestones, savings } from '@/lib/quit';
import type { QuitTracker } from '@/lib/quitTypes';
import type { useQuit } from '@/hooks/useQuit';

type Props = {
  t: QuitTracker; q: ReturnType<typeof useQuit>; now: number; drag: () => void; isActive: boolean;
  canDrag: boolean; onOpen: () => void; onMenu: () => void; onSos: () => void;
  onMove: (d: -1 | 1) => void; onFormatError: (e: unknown) => void;
};

export function QuitTrackerCard({ t, q, now, drag, isActive, canDrag, onOpen, onMenu, onSos, onMove, onFormatError }: Props) {
  const c = useColors();
  const title = quitTrackerTitle(t);
  const ms = milestones(t, now); const pct = Math.floor(ms.progress * 100);
  return (
    <View style={{ transform: [{ scale: isActive ? 1.02 : 1 }] }}>
      <Card testID={`tracker-${t.id}`} style={{ gap: 8, borderLeftWidth: 5, borderLeftColor: t.color, marginBottom: 14, opacity: isActive ? 0.95 : 1 }}>
        <View pointerEvents="box-none" style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6, zIndex: 1, marginBottom: canDrag ? -44 : 0 }}>
          <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={`${title}, details and history`}
            style={{ flex: 1, minWidth: 0, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <T v="h3">{t.icon}</T>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T v="h2" color={c.primary} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.95}
                style={{ fontFamily: 'Outfit_500Medium', letterSpacing: 0 }}>{quitCardHeading(t)}</T>
            </View>
          </Pressable>
          <View style={{ width: 44, alignItems: 'center' }}>
          <TrackerMenuTrigger tracker={t} onPress={onMenu} />
          {canDrag ? (
            <Pressable testID={`drag-${t.id}`} onLongPress={drag} delayLongPress={200} hitSlop={4}
              accessibilityRole="adjustable" accessibilityLabel={`Hold and drag ${title} to reorder`}
              accessibilityActions={[{ name: 'increment', label: 'Move down' }, { name: 'decrement', label: 'Move up' }]}
              onAccessibilityAction={e => onMove(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
              style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Feather name="menu" size={20} color={c.mutedForeground} />
            </Pressable>
          ) : null}
          </View>
        </View>
        {/* The grip shares the counter's right gutter without increasing the card height. */}
        <View style={{ paddingRight: canDrag ? 50 : 0 }}>
          <Counter tracker={t} now={now} format={trackerFormat(t, q)} hero onCycle={() => q.setFormat(t.id, nextFormat(trackerFormat(t, q))).catch(onFormatError)} />
        </View>
        <View style={{ gap: 5 }} accessible accessibilityLabel={`Next milestone ${ms.next.label}, ${pct} percent`}>
          <View style={{ height: 4, borderRadius: 2, backgroundColor: c.muted, overflow: 'hidden' }}>
            <View style={{ height: 4, width: `${pct}%`, backgroundColor: t.color }} />
          </View>
          <T v="h3" numberOfLines={1}>Next: {ms.next.label} · {pct}%</T>
        </View>
        {t.spend > 0 || t.minutesPerDay > 0 ? (() => {
          const sv = savings(t, now);
          const parts = [t.spend > 0 ? `${money(sv.saved, q.settings.currency)} saved` : '', t.minutesPerDay > 0 ? `${formatReclaimedTime(sv.reclaimedHours)} reclaimed` : ''].filter(Boolean);
          return <T v="small" muted numberOfLines={1}>{parts.join(' · ')}</T>;
        })() : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <T v="body" color={c.foreground} numberOfLines={1} style={{ flex: 1, fontSize: 17, fontFamily: 'Inter_500Medium' }}>Quit {new Date(t.quitAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</T>
          <Tap style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 5 }} testID={`sos-${t.id}`} accessibilityRole="button" accessibilityLabel={`Feeling an urge? Support for ${title}`} onPress={onSos}>
            <Feather name="life-buoy" size={15} color={c.primary} />
            <T v="small" color={c.primary}>Feeling an urge?</T>
          </Tap>
        </View>
      </Card>
    </View>
  );
}
