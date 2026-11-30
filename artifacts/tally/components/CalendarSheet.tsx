import React, { useMemo, useRef, useState } from 'react';
import { Modal, PanResponder, Pressable, View } from 'react-native';
import { dateKey, parseDate } from '@/lib/calculations';
import { overallDays } from '@/lib/report';
import { useConsistencyNow } from '@/hooks/useConsistencyNow';
import { useHabits } from '@/contexts/HabitContext';
import { useColors } from '@/hooks/useColors';
import { IconButton, T, Tap, useBottom } from '@/components/ui';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const HEAD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function CalendarSheet({ visible, today, current, onClose, onPick }: {
  visible: boolean; today: string; current: string; onClose: () => void; onPick: (d: string) => void;
}) {
  const c = useColors();
  const bottom = useBottom();
  const { habits, logs, quit, settings } = useHabits();
  const now = useConsistencyNow(today, settings, quit?.trackers);
  const [ym, setYm] = useState(() => { const d = parseDate(current); return { y: d.getFullYear(), m: d.getMonth() }; });
  const t = parseDate(today);
  const atMax = ym.y === t.getFullYear() && ym.m === t.getMonth();
  const shift = (n: number) => setYm(p => {
    const d = new Date(p.y, p.m + n, 1, 12);
    if (d.getFullYear() < 100 || d > new Date(t.getFullYear(), t.getMonth(), 1, 12)) return p;
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const shiftRef = useRef(shift); shiftRef.current = shift;
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 16 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderRelease: (_, g) => { if (g.dx < -45) shiftRef.current(1); else if (g.dx > 45) shiftRef.current(-1); },
  })).current;

  const ws = settings.weekStartsOn;
  const cells = useMemo(() => {
    const first = new Date(ym.y, ym.m, 1, 12);
    const lead = (first.getDay() - ws + 7) % 7;
    const dim = new Date(ym.y, ym.m + 1, 0, 12).getDate();
    const days = overallDays(habits, logs, dateKey(first), dateKey(new Date(ym.y, ym.m, dim, 12)), today, settings, quit, now);
    const out: ({ d: string; n: number; level: 0 | 1 | 2; future: boolean } | null)[] = [];
    for (let i = 0; i < lead; i++) out.push(null);
    for (let n = 1; n <= dim; n++) {
      const d = dateKey(new Date(ym.y, ym.m, n, 12));
      const future = d > today;
      let level: 0 | 1 | 2 = 0;
      if (!future) {
        const day = days[n - 1];
        level = day.total > 0 && day.completed === day.total ? 2 : day.completed > 0 ? 1 : 0;
      }
      out.push({ d, n, level, future });
    }
    while (out.length % 7) out.push(null);
    return out;
  }, [ym, habits, logs, quit, settings, now, today, ws]);

  const rows: typeof cells[] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  const heads = Array.from({ length: 7 }, (_, i) => HEAD[(ws + i) % 7]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}
      onShow={() => { const d = parseDate(current); setYm({ y: d.getFullYear(), m: d.getMonth() }); }}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: '#0006', justifyContent: 'flex-end' }}>
        <Pressable style={{ backgroundColor: c.background, borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 20, paddingBottom: bottom + 20 }} testID="calendar-sheet">
          <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: c.border, marginBottom: 12 }} />
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <IconButton name="chevron-left" onPress={() => shift(-1)} testID="cal-prev" label="Previous month" />
            <T v="h2" style={{ flex: 1, textAlign: 'center' }}>{MONTHS[ym.m]} {ym.y}</T>
            <View style={{ opacity: atMax ? 0.3 : 1 }}>
              <IconButton name="chevron-right" onPress={() => shift(1)} testID="cal-next" label="Next month" />
            </View>
          </View>
          <T v="small" muted style={{ textAlign: 'center', marginTop: 4, fontSize: 11.5 }}>Habit goals and daily quit check-ins included</T>
          <View style={{ flexDirection: 'row', marginTop: 8 }}>
            {heads.map((h, i) => <T key={i} v="label" muted style={{ flex: 1, textAlign: 'center', fontSize: 10.5 }}>{h}</T>)}
          </View>
          <View {...pan.panHandlers} style={{ marginTop: 6, minHeight: 6 * 46 }}>
            {rows.map((r, ri) => (
              <View key={ri} style={{ flexDirection: 'row' }}>
                {r.map((cell, ci) => {
                  if (!cell) return <View key={ci} style={{ flex: 1, height: 46 }} />;
                  const isToday = cell.d === today; const sel = cell.d === current;
                  const bg = cell.level === 2 ? c.primary : cell.level === 1 ? c.primary + '45' : 'transparent';
                  const fg = cell.level === 2 ? c.primaryForeground : cell.future ? c.mutedForeground : c.foreground;
                  return (
                    <View key={ci} style={{ flex: 1, height: 46, alignItems: 'center', justifyContent: 'center' }}>
                      <Tap disabled={cell.future} onPress={() => onPick(cell.d)} testID={`cal-${cell.d}`}
                        accessibilityLabel={`${cell.d}${isToday ? ', today' : ''}${cell.level === 2 ? ', all complete' : cell.level === 1 ? ', partly complete' : ''}`}
                        style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: bg,
                          borderWidth: sel || isToday ? 2 : 1, borderColor: sel ? c.foreground : isToday ? c.primary : cell.level ? 'transparent' : c.border, opacity: cell.future ? 0.35 : 1 }}>
                        <T v="small" color={fg} style={{ fontFamily: isToday ? 'Inter_700Bold' : 'Inter_500Medium' }}>{cell.n}</T>
                      </Tap>
                    </View>
                  );
                })}
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 10 }}>
            {[['None', 'transparent', c.border], ['Some', c.primary + '45', 'transparent'], ['All', c.primary, 'transparent']].map(([l, bg, bd]) => (
              <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: bg, borderWidth: 1, borderColor: bd }} />
                <T v="small" muted style={{ fontSize: 11.5 }}>{l}</T>
              </View>
            ))}
            <View style={{ flex: 1 }} />
            <Tap onPress={() => onPick(today)} testID="cal-today" style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: c.secondary }}>
              <T v="small" color={c.secondaryForeground}>Today</T>
            </Tap>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
