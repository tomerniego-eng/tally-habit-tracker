import React, { useEffect, useMemo, useRef } from 'react';
import { PanResponder, PixelRatio, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { Habit, Progress } from '@/lib/types';
import { useColors } from '@/hooks/useColors';
import { Ring, T, Tap, fmt } from '@/components/ui';
import { useHabits } from '@/contexts/HabitContext';
import { streakAsOf } from '@/lib/calculations';
import { periodLabel } from '@/lib/phase2';
import { dayReading } from '@/components/report/shared';

// Match fixed drag slots to Dynamic Type; never enlarge text inside an 88px box.
export const ROW_H = Math.max(88, Math.ceil(88 * PixelRatio.getFontScale()));
export const SLOT = ROW_H + 12;

export function describe(h: Habit, p: Progress): { main: string; sub: string } {
  if (h.type === 'measure') return { main: `Measured in ${h.unit}`, sub: 'Daily readings' };
  const per = h.period === 'daily' ? '' : ` this ${h.period === 'weekly' ? 'week' : h.period === 'monthly' ? 'month' : 'year'}`;
  const main = h.type === 'build' ? `${fmt(p.total)} / ${fmt(h.target)} ${h.unit}${per}` : `${fmt(p.total)} of ${fmt(h.target)} ${h.unit} max${per}`;
  const sub = p.inactive ? 'Paused period' : p.skipped ? 'Skipped' : p.status === 'complete' ? (h.type === 'limit' ? 'Kept within your limit' : 'Done') : p.status === 'over' ? 'Over your limit'
    : p.status === 'missed' ? 'Missed' : h.type === 'limit' ? 'Pending until the period ends' : p.total > 0 ? 'In progress' : 'Not started';
  return { main, sub };
}

const UNITS: Record<string, string> = { minutes: 'min', minute: 'min', hours: 'hr', hour: 'hr', glasses: 'gl', glass: 'gl', pages: 'pg', page: 'pg', times: '×', time: '×', steps: 'steps', kilometres: 'km', kilometers: 'km', litres: 'L', liters: 'L', millilitres: 'ml', grams: 'g' };
function tapLabel(h: Habit): string {
  const u = UNITS[h.unit.trim().toLowerCase()] ?? (h.unit.length > 5 ? h.unit.slice(0, 4) : h.unit);
  return `+${fmt(h.increment)}${u === '×' ? '×' : ' ' + u}`;
}

export function HabitRow({ habit, progress, date, onTap, onMore, handle, dragging }: {
  habit: Habit; progress: Progress; date: string; onTap: () => void; onMore: () => void;
  handle?: ReturnType<typeof PanResponder.create>['panHandlers']; dragging?: boolean;
}) {
  const c = useColors();
  const { logs, settings, today } = useHabits();
  const streak = useMemo(() => streakAsOf(habit, date, logs, today, settings), [habit, date, logs, today, settings]);
  const pop = useSharedValue(1);
  const prev = useRef(progress.successful);
  useEffect(() => {
    if (progress.successful && !prev.current) pop.value = withSequence(withSpring(1.22, { damping: 6 }), withSpring(1, { damping: 9 }));
    prev.current = progress.successful;
  }, [progress.successful, pop]);
  const ringStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const isM = habit.type === 'measure';
  const reading = isM ? dayReading(logs, habit.id, date) : null;
  const done = !isM && (progress.successful || progress.skipped);
  const ratio = habit.type === 'limit' ? (habit.target === 0 ? (progress.total > 0 ? 1 : 0) : Math.min(1, progress.total / habit.target)) : progress.ratio;
  const over = progress.status === 'over';
  const ringColor = over ? c.destructive : habit.color;
  const description = describe(habit, progress);
  const period = periodLabel(habit, progress, date);
  const main = isM ? (reading === null ? `No reading yet · ${habit.unit}` : `${fmt(reading)} ${habit.unit}`) : period?.startsWith('Done this ') ? period : period
    ? `${fmt(progress.total)} / ${fmt(habit.target)}${habit.type === 'limit' ? ' max' : ''} · ${period}`
    : description.main;
  const sub = isM ? (reading === null ? 'Tap to log a reading' : date === today ? 'Latest reading today' : 'Latest reading for this day') : habit.period === 'daily' ? description.sub : `${habit.type === 'limit' ? 'Up to ' : ''}${fmt(habit.target)} ${habit.unit} · ${description.sub}`;
  return (
    <Tap onPress={onTap} onLongPress={onMore} delayLongPress={350} testID={`habit-${habit.id}`}
      style={{ height: ROW_H, borderRadius: 26, backgroundColor: done ? habit.color + '1A' : c.card, borderWidth: 1, borderColor: done ? habit.color + '55' : c.border,
        flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingRight: 4, gap: 8, opacity: progress.skipped ? 0.7 : 1,
        shadowColor: habit.color, shadowOpacity: dragging ? 0.35 : 0.08, shadowRadius: dragging ? 16 : 8, shadowOffset: { width: 0, height: 4 }, elevation: dragging ? 8 : 1 }}>
      {isM ? (
        <View testID={`measure-icon-${habit.id}`} style={{ width: 58, height: 58, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: habit.color + '26', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 21 }}>{habit.icon}</Text>
          </View>
        </View>
      ) : <Animated.View style={ringStyle}>
        <Ring size={58} stroke={6} progress={progress.skipped ? 0 : ratio} color={ringColor} track={habit.color + '30'}>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: habit.color + '26', alignItems: 'center', justifyContent: 'center' }}>
            {progress.skipped ? <Feather name="skip-forward" size={18} color={c.mutedForeground} /> : <Text style={{ fontSize: 21 }}>{habit.icon}</Text>}
          </View>
        </Ring>
      </Animated.View>}
      <View style={{ flex: 1 }}>
        <T v="h3" numberOfLines={1} style={{ textDecorationLine: progress.skipped ? 'line-through' : 'none' }}>{habit.name}</T>
        <T v="small" muted numberOfLines={2} style={{ marginTop: 2, fontSize: 12 }}>{main}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }}>
          <T v="small" color={over ? c.destructive : progress.successful ? c.success : c.mutedForeground} numberOfLines={1} style={{ flex: 1, fontSize: 11 }}>{sub}</T>
          <View style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999, backgroundColor: habit.color + '22', maxWidth: 76 }} testID={`amount-${habit.id}`}>
            <T v="small" color={habit.color} numberOfLines={1} style={{ fontSize: 11, fontFamily: 'Inter_700Bold' }}>{isM ? 'Log' : tapLabel(habit)}</T>
          </View>
        </View>
      </View>
      {isM ? null : <View accessible accessibilityLabel={`Streak: ${streak} ${habit.period === 'daily' ? 'days' : habit.period === 'weekly' ? 'weeks' : habit.period === 'monthly' ? 'months' : 'years'}`} style={{ alignItems: 'center', gap: 2 }}>
        <Feather name="zap" size={13} color={streak > 0 ? habit.color : c.mutedForeground} />
        <T v="small" color={streak > 0 ? habit.color : c.mutedForeground}>{streak}</T>
      </View>}
      {!isM && progress.successful ? <Feather name="check-circle" size={22} color={habit.color} /> : null}
      <Tap onPress={onMore} hitSlop={6} testID={`more-${habit.id}`} style={{ width: 38, height: 44, alignItems: 'center', justifyContent: 'center' }}>
        <Feather name="more-horizontal" size={20} color={c.mutedForeground} />
      </Tap>
      {handle ? (
        <View {...handle} style={{ width: 34, height: ROW_H, alignItems: 'center', justifyContent: 'center' }} testID={`drag-${habit.id}`}>
          <Feather name="menu" size={18} color={c.mutedForeground} />
        </View>
      ) : <View style={{ width: 8 }} />}
    </Tap>
  );
}

// Fixed-slot drag reorder using PanResponder (Expo Go compatible).
function DragItem({ index, count, shift, onStart, onHover, onDrop, children }: {
  index: number; count: number; shift: number;
  onStart: () => void; onHover: (i: number) => void; onDrop: (from: number, to: number) => void;
  children: (handle: ReturnType<typeof PanResponder.create>['panHandlers'], dragging: boolean) => React.ReactNode;
}) {
  const dy = useSharedValue(0);
  const sh = useSharedValue(0);
  const lift = useSharedValue(1);
  const [dragging, setDragging] = React.useState(false);
  const live = useRef({ index, count, onStart, onHover, onDrop, last: -1 });
  live.current = { ...live.current, index, count, onStart, onHover, onDrop };
  useEffect(() => { sh.value = withTiming(shift, { duration: 160 }); }, [shift, sh]);
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { live.current.last = live.current.index; lift.value = withTiming(1.03, { duration: 120 }); setDragging(true); live.current.onStart(); },
    onPanResponderMove: (_, g) => {
      dy.value = g.dy;
      const t = Math.max(0, Math.min(live.current.count - 1, Math.round(live.current.index + g.dy / SLOT)));
      if (t !== live.current.last) { live.current.last = t; live.current.onHover(t); }
    },
    onPanResponderRelease: () => { const l = live.current; dy.value = 0; lift.value = 1; setDragging(false); l.onDrop(l.index, l.last < 0 ? l.index : l.last); },
    onPanResponderTerminate: () => { dy.value = 0; lift.value = 1; setDragging(false); live.current.onDrop(live.current.index, live.current.index); },
  })).current;
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: dragging ? dy.value : sh.value }, { scale: lift.value }], zIndex: dragging ? 10 : 0 }));
  return <Animated.View style={[{ marginBottom: 12 }, style]}>{children(pan.panHandlers, dragging)}</Animated.View>;
}

export function DragList<I extends { id: string }>({ items, onReorder, onDragState, render }: {
  items: I[]; onReorder: (ids: string[]) => void; onDragState: (d: boolean) => void;
  render: (item: I, handle: ReturnType<typeof PanResponder.create>['panHandlers'] | undefined, dragging: boolean) => React.ReactNode;
}) {
  const [from, setFrom] = React.useState(-1);
  const [hover, setHover] = React.useState(-1);
  const [local, setLocal] = React.useState<string[] | null>(null);
  const key = items.map(i => i.id).join('|');
  useEffect(() => { if (local && local.join('|') === key) setLocal(null); }, [key, local]);
  const shown = local && local.length === items.length && local.every(id => items.some(i => i.id === id))
    ? local.map(id => items.find(i => i.id === id)!) : items;
  return (
    <View>
      {shown.map((item, i) => {
        let shift = 0;
        if (from >= 0 && hover >= 0 && i !== from) {
          if (from < hover && i > from && i <= hover) shift = -SLOT;
          if (from > hover && i >= hover && i < from) shift = SLOT;
        }
        return (
          <DragItem key={item.id} index={i} count={shown.length} shift={shift}
            onStart={() => { setFrom(i); setHover(i); onDragState(true); }}
            onHover={setHover}
            onDrop={(f, t) => {
              setFrom(-1); setHover(-1); onDragState(false);
              if (f === t) return;
              const ids = shown.map(x => x.id); const [m] = ids.splice(f, 1); ids.splice(t, 0, m);
              setLocal(ids); onReorder(ids);
            }}>
            {(h, d) => render(item, shown.length > 1 ? h : undefined, d)}
          </DragItem>
        );
      })}
    </View>
  );
}
