import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { DateStrip, ScrollTarget } from '@/components/DateStrip';
import { CalendarSheet } from '@/components/CalendarSheet';
import { Feather } from '@expo/vector-icons';
import { useHabits } from '@/contexts/HabitContext';
import { addDays, getProgress, isScheduled, parseDate } from '@/lib/calculations';
import { overallDays } from '@/lib/report';
import { useConsistencyNow } from '@/hooks/useConsistencyNow';
import { Habit, Progress, TimeOfDay } from '@/lib/types';
import { useColors } from '@/hooks/useColors';
import { Button, IconButton, Ring, Skeleton, T, Tap, errMsg, haptic, prettyDate, useTop } from '@/components/ui';
import { DragList, HabitRow } from '@/components/HabitRow';
import { LogSheet } from '@/components/LogSheet';
import { ActiveTimerBanner } from '@/components/ActiveTimerBanner';
import { Celebration } from '@/components/Celebration';
import { DailyQuitCheckIns } from '@/components/quit/DailyQuitCheckIns';

type Row = { h: Habit; p: Progress };
const TOD: { k: TimeOfDay; icon: keyof typeof Feather.glyphMap }[] = [
  { k: 'Morning', icon: 'sunrise' }, { k: 'Afternoon', icon: 'sun' }, { k: 'Evening', icon: 'moon' }, { k: 'Anytime', icon: 'clock' }];

export default function Today() {
  const c = useColors();
  const top = useTop();
  const { habits, logs, quit, settings, ready, error, today, refresh, logAmount, reorderHabits } = useHabits();
  const now = useConsistencyNow(today, settings, quit?.trackers);
  const [sel, setSel] = useState<string | null>(null);
  const date = sel ?? today;
  const [sheet, setSheet] = useState<string | null>(null);
  const [jump, setJump] = useState(false);
  const [burst, setBurst] = useState(0);
  const [completionName, setCompletionName] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [target, setTarget] = useState<ScrollTarget>(null);
  const nRef = useRef(0);
  const scrollRef = useRef<ScrollView>(null);
  const scrollOffsetRef = useRef(0);
  const scrollMaxRef = useRef(0);
  const scrollSizeRef = useRef({ height: 0, content: 0 });
  const future = date > today;
  const reveal = useCallback((d: string) => { nRef.current += 1; setTarget({ date: d, n: nRef.current }); }, []);
  const pickDay = useCallback((d: string) => {
    if (d > today) return;
    setSel(d === today ? null : d); haptic(settings.haptics, 'select');
  }, [today, settings.haptics]);
  const goDate = (d: string) => { if (d > today) return; setSel(d === today ? null : d); reveal(d); };
  const params = useLocalSearchParams<{ date?: string; navigationId?: string }>();
  const qd = Array.isArray(params.date) ? params.date[0] : params.date;
  const nid = Array.isArray(params.navigationId) ? params.navigationId[0] : params.navigationId;
  const lastQd = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!qd) return;
    const key = `${qd}|${nid ?? ''}`;
    if (key === lastQd.current) return;
    lastQd.current = key;
    try { parseDate(qd); } catch { return; }
    if (qd > today) return;
    setSel(qd === today ? null : qd); reveal(qd);
  }, [qd, nid, today, reveal]);

  const rows: Row[] = useMemo(() => habits.filter(h => isScheduled(h, date)).sort((a, b) => a.order - b.order)
    .map(h => ({ h, p: getProgress(h, logs, date, today, settings) })), [habits, logs, date, today, settings]);
  const dc = useMemo(() => {
    const day = overallDays(habits, logs, date, date, today, settings, quit, now)[0];
    return { completed: day.completed, total: day.total, percent: Math.round(day.value ?? 0) };
  }, [habits, logs, quit, date, today, settings, now]);
  const pending = rows.filter(r => !r.p.skipped && !r.p.successful && r.h.type === 'limit' && r.p.status === 'pending').length;
  const previous = useRef<{ date: string; ids: Set<string>; total: number } | null>(null);
  useEffect(() => {
    if (!ready) return;
    const ids = new Set(rows.filter(r => r.p.successful).map(r => r.h.id));
    const before = previous.current;
    previous.current = { date, ids, total: dc.total };
    if (!before || before.date !== date || before.total !== dc.total) return;
    const newlyCompleted = rows.find(r => r.p.successful && !before.ids.has(r.h.id));
    if (!newlyCompleted) return;
    if (dc.total > 0 && dc.completed === dc.total) {
      setCompletionName(null); setBurst(b => b + 1);
    } else {
      setCompletionName(newlyCompleted.h.name);
    }
  }, [ready, rows, dc.total, dc.completed, date]);
  useEffect(() => {
    if (!completionName) return;
    const timeout = setTimeout(() => setCompletionName(null), 1800);
    return () => clearTimeout(timeout);
  }, [completionName]);

  const fail = (e: unknown) => { haptic(settings.haptics, 'warn'); Alert.alert('Could not save', errMsg(e)); };

  const tap = useCallback((r: Row) => {
    if (future) { Alert.alert('Not yet', 'Future days can be viewed but not logged.'); return; }
    if (r.p.skipped || r.h.type === 'measure') { setSheet(r.h.id); return; }
    const completes = r.h.type === 'build' && !r.p.successful && r.p.total + r.h.increment >= r.h.target;
    haptic(settings.haptics, 'tap');
    logAmount(r.h.id, date, r.h.increment).then(() => {
      if (completes) haptic(settings.haptics, 'success');
    }).catch(fail);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [future, dc, date, settings.haptics, logAmount]);

  const reorderGroup = (openIds: string[]) => {
    const all = [...habits].sort((a, b) => a.order - b.order).map(h => h.id);
    const set = new Set(openIds); const slots = all.map((id, i) => (set.has(id) ? i : -1)).filter(i => i >= 0);
    slots.forEach((s, i) => { all[s] = openIds[i]; });
    reorderHabits(all).catch(fail);
  };

  const groups: { key: string; title: string; icon: keyof typeof Feather.glyphMap; rows: Row[] }[] = [
    ...TOD.map(t => ({ key: t.k, title: t.k, icon: t.icon, rows: rows.filter(r => r.h.period === 'daily' && r.h.timeOfDay === t.k) })),
    { key: 'w', title: 'This week', icon: 'calendar' as const, rows: rows.filter(r => r.h.period === 'weekly') },
    { key: 'm', title: 'This month', icon: 'calendar' as const, rows: rows.filter(r => r.h.period === 'monthly') },
    { key: 'y', title: 'This year', icon: 'calendar' as const, rows: rows.filter(r => r.h.period === 'yearly') },
  ].filter(g => g.rows.length);

  const title = date === today ? 'Today' : date === addDays(today, -1) ? 'Yesterday' : prettyDate(date).split(' ')[0];

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScrollView ref={scrollRef}
        onLayout={e => { scrollSizeRef.current.height = e.nativeEvent.layout.height; scrollMaxRef.current = Math.max(0, scrollSizeRef.current.content - scrollSizeRef.current.height); }}
        onContentSizeChange={(_w, h) => { scrollSizeRef.current.content = h; scrollMaxRef.current = Math.max(0, h - scrollSizeRef.current.height); }}
        onScroll={e => { scrollOffsetRef.current = e.nativeEvent.contentOffset.y; }} scrollEventThrottle={16} scrollEnabled={!dragging} contentContainerStyle={{ paddingTop: top + 14, paddingBottom: 130 }} showsVerticalScrollIndicator={false}>
        <View style={{ paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <T v="small" muted>{prettyDate(date)}</T>
            <T v="title">{title}</T>
          </View>
          {date < today ? (
            <Tap onPress={() => goDate(today)} testID="go-today" accessibilityLabel="Back to today"
              style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: c.secondary, marginRight: 4 }}>
              <T v="small" color={c.secondaryForeground}>Today</T>
            </Tap>
          ) : null}
          <IconButton name="users" onPress={() => router.push('/friends' as never)} testID="open-friends" label="Friends" />
          <IconButton name="calendar" onPress={() => setJump(true)} testID="jump-date" label="Jump to a date" />
          <IconButton name="plus-circle" onPress={() => router.push('/habit/edit' as never)} color={c.primary} size={26} testID="add-habit" label="New habit" />
        </View>

        <DateStrip today={today} selected={date} onSelect={pickDay} target={target} />
        {date < today ? (
          <View style={{ paddingHorizontal: 20, marginTop: -4, marginBottom: 6 }}>
            <T v="small" muted style={{ fontSize: 12 }}>Viewing a past day. New habits start today unless you set an earlier start date.</T>
          </View>
        ) : null}

        {!ready && !error ? (
          <View style={{ paddingHorizontal: 20, gap: 12, marginTop: 8 }}><Skeleton h={90} /><Skeleton h={90} /><Skeleton h={90} /></View>
        ) : error ? (
          <View style={{ margin: 20, padding: 20, borderRadius: c.radius, backgroundColor: c.destructive + '1A', gap: 12 }}>
            <T v="h3" color={c.destructive}>Your habits could not be loaded</T>
            <T v="body" muted>{error}</T>
            <Button label="Try again" icon="refresh-cw" onPress={() => void refresh()} />
          </View>
        ) : habits.length === 0 && !quit?.trackers.some(t => !t.archived) ? (
          <View style={{ margin: 20, padding: 26, borderRadius: 32, backgroundColor: c.card, borderWidth: 1, borderColor: c.border, alignItems: 'center', gap: 10 }}>
            <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
              <Feather name="feather" size={30} color={c.accentForeground} />
            </View>
            <T v="h2" style={{ marginTop: 6 }}>A quiet page</T>
            <T v="body" muted style={{ textAlign: 'center' }}>No habits scheduled for {date === today ? 'today' : 'this day'}. Add a habit to start tracking.</T>
            <Button label="Create a habit" icon="plus" onPress={() => router.push('/habit/edit' as never)} style={{ alignSelf: 'stretch', marginTop: 10 }} testID="empty-create" />
            <Button label="Browse templates" icon="grid" variant="soft" onPress={() => router.push('/templates' as never)} style={{ alignSelf: 'stretch' }} />
          </View>
        ) : (
          <View style={{ paddingHorizontal: 20 }}>
            <ActiveTimerBanner />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16, borderRadius: 28, backgroundColor: c.card, borderWidth: 1, borderColor: c.border, marginBottom: 8 }}>
              <Ring size={64} stroke={7} progress={dc.total ? dc.completed / dc.total : 0} color={c.primary} track={c.muted}>
                <T v="small" style={{ fontFamily: 'Inter_700Bold' }}>{dc.percent}%</T>
              </Ring>
              <View style={{ flex: 1 }}>
                <T v="h3">{dc.total === 0 ? 'Nothing scheduled' : dc.completed === dc.total ? 'All done. Well kept.' : `${dc.completed} of ${dc.total} complete`}</T>
                <T v="small" muted>{future ? 'Future day, view only.' : pending ? `${pending} limit${pending > 1 ? 's' : ''} pending until the period ends` : dc.total ? 'One tap at a time.' : 'A free day.'}</T>
              </View>
            </View>
            {rows.length === 0 && !quit?.trackers.some(t => !t.archived) ? <T v="body" muted style={{ textAlign: 'center', marginTop: 30 }}>No habits are scheduled for this day.</T> : null}
            {groups.map(g => (
              <Group key={g.key} date={date} title={g.title} icon={g.icon} rows={g.rows} collapse={settings.completedBehavior === 'collapse'}
                onTap={tap} onMore={id => setSheet(id)} onDragState={setDragging} onReorder={reorderGroup} />
            ))}
          </View>
        )}
        {ready && !error ? <View style={{ paddingHorizontal: 20 }}><DailyQuitCheckIns date={date} scrollRef={scrollRef} scrollOffsetRef={scrollOffsetRef} scrollMaxRef={scrollMaxRef} onDragStateChange={setDragging} /></View> : null}
      </ScrollView>
      <LogSheet habitId={sheet} date={date} onClose={() => setSheet(null)} />
      <CalendarSheet visible={jump} today={today} current={date} onClose={() => setJump(false)} onPick={d => { setJump(false); goDate(d); }} />
      {completionName ? <View pointerEvents="none" style={{ position: 'absolute', bottom: 105, left: 24, right: 24, padding: 16, borderRadius: 20, backgroundColor: c.primary, alignItems: 'center' }}>
        <T v="h3" color={c.primaryForeground}>{completionName} complete</T>
      </View> : null}
      {burst > 0 ? <Celebration key={burst} onDone={() => setBurst(0)} /> : null}
    </View>
  );
}

function Group({ date, title, icon, rows, collapse, onTap, onMore, onDragState, onReorder }: {
  date: string; title: string; icon: keyof typeof Feather.glyphMap; rows: Row[]; collapse: boolean;
  onTap: (r: Row) => void; onMore: (id: string) => void; onDragState: (d: boolean) => void; onReorder: (ids: string[]) => void;
}) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const isDone = (r: Row) => r.p.successful || r.p.skipped;
  const active = rows.filter(r => !isDone(r)); const done = rows.filter(isDone);
  const map = new Map(rows.map(r => [r.h.id, r]));
  const items = active.map(r => ({ id: r.h.id }));
  return (
    <View style={{ marginTop: 18 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10, marginLeft: 4 }}>
        <Feather name={icon} size={15} color={c.mutedForeground} />
        <T v="label" muted>{title}</T>
        <T v="label" muted style={{ opacity: 0.6 }}>{done.length}/{rows.length}</T>
      </View>
      <DragList items={items} onReorder={onReorder} onDragState={onDragState}
        render={(it, handle, dragging) => { const r = map.get(it.id)!; return <HabitRow habit={r.h} progress={r.p} date={date} onTap={() => onTap(r)} onMore={() => onMore(r.h.id)} handle={handle} dragging={dragging} />; }} />
      {done.length > 0 && collapse ? (
        <Tap onPress={() => setOpen(o => !o)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 6 }}>
          <Feather name={open ? 'chevron-down' : 'chevron-right'} size={16} color={c.mutedForeground} />
          <T v="small" muted>{done.length} completed</T>
        </Tap>
      ) : null}
      {(!collapse || open) && done.map(r => (
        <View key={r.h.id} style={{ marginBottom: 12 }}>
          <HabitRow habit={r.h} progress={r.p} date={date} onTap={() => onTap(r)} onMore={() => onMore(r.h.id)} />
        </View>
      ))}
    </View>
  );
}
