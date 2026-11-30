import React from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useHabits } from '@/contexts/HabitContext';
import { getProgress, getStats, streakAsOf } from '@/lib/calculations';
import { useColors } from '@/hooks/useColors';
import { describe } from '@/components/HabitRow';
import { HabitReport } from '@/components/report/HabitReport';
import { Button, Card, IconButton, Ring, ScreenHeader, T, errMsg, fmt, prettyDate, useBottom } from '@/components/ui';

export default function Details() {
  const c = useColors();
  const bottom = useBottom();
  const { id, date: selectedDate } = useLocalSearchParams<{ id: string; date?: string }>();
  const { habits, logs, settings, today, ready, archiveHabit, deleteHabit } = useHabits();
  const h = habits.find(x => x.id === id);
  if (!h) return (
    <View style={{ flex: 1, backgroundColor: c.background }}><ScreenHeader />
      <T v="body" muted style={{ textAlign: 'center', marginTop: 60 }}>{ready ? 'This habit no longer exists.' : 'Loading…'}</T></View>
  );
  const date = selectedDate && /^\d{4}-\d{2}-\d{2}$/.test(selectedDate) && selectedDate <= today ? selectedDate : today;
  const p = getProgress(h, logs, date, today, settings);
  const s = getStats(h, logs, today, settings, date);
  const streak = streakAsOf(h, date, logs, today, settings);
  const best = getStats(h, logs, today, settings).bestStreak;
  const { main, sub } = describe(h, p);
  const notes = logs.filter(l => l.habitId === h.id && l.note && l.date <= date).sort((a, b) => (a.date < b.date ? 1 : -1));
  const act = (fn: () => Promise<void>, back: boolean) => fn().then(() => back && router.back()).catch(e => Alert.alert('Could not save', errMsg(e)));
  const Stat = ({ label, value, grey }: { label: string; value: string; grey?: boolean }) => (
    <Card style={{ flexBasis: '47%', flexGrow: 1, padding: 16 }}><T v="label" muted>{label}</T><T v="title" color={grey ? c.mutedForeground : c.foreground} style={{ fontSize: 26, marginTop: 4 }}>{value}</T></Card>
  );
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title={h.name} right={<IconButton name="edit-2" onPress={() => router.push(`/habit/edit?id=${h.id}` as never)} label="Edit" />} />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: bottom + 40, gap: 12 }}>
        <T v="small" muted>As of {prettyDate(date)}{date === today ? ' (so far)' : ' (end of day)'}</T>
        {h.type === 'measure' ? <View style={{ alignItems: 'center', gap: 6 }}><View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: h.color + '30', alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 42 }}>{h.icon}</Text></View><T v="small" muted>Measured in {h.unit}. No goal or streak.</T></View> : null}
        {h.type === 'measure' ? <HabitReport habit={h} /> : <>
        <View style={{ alignItems: 'center', gap: 6, marginBottom: 8 }}>
          <Ring size={140} stroke={12} progress={h.type === 'limit' ? (h.target ? Math.min(1, p.total / h.target) : p.total > 0 ? 1 : 0) : p.ratio} color={p.status === 'over' ? c.destructive : h.color} track={h.color + '30'}>
            <Text style={{ fontSize: 52 }}>{h.icon}</Text>
          </Ring>
          <T v="h3" style={{ marginTop: 8 }}>{main}</T>
          <T v="small" muted>{sub}</T>
          {h.why ? <T v="body" muted style={{ textAlign: 'center', marginTop: 6 }}>{h.why}</T> : null}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          <Stat label="Streak on this date" value={String(streak)} grey={streak === 0} />
          <Stat label="Best streak (all dates)" value={String(best)} grey={best === 0} />
          <Stat label="Completion rate" value={`${Math.round(s.completionRate * 100)}%`} />
          <Stat label="All-time total" value={`${fmt(s.allTimeTotal)}`} />
        </View>
        <T v="small" muted>{s.successes} of {s.eligiblePeriods} scored periods succeeded. Unfinished, skipped and paused periods are excluded. Totals are in {h.unit}. Started {prettyDate(h.startDate)}{h.startTime ? ` at ${h.startTime}` : ''}.</T>
        <Button label="Open full report" icon="bar-chart-2" variant="soft" onPress={() => router.push('/report' as never)} />
        </>}
        {h.inactivePeriods?.length ? <Card style={{ gap: 6 }}>
          <T v="label" muted>Inactive periods</T>
          {h.inactivePeriods.map((range, i) => <T key={`${range.start}-${i}`} v="small" muted>{range.reason === 'archive' ? 'Archived' : 'Paused'} {prettyDate(range.start)} → {range.end ? `restored ${prettyDate(range.end)}` : 'still inactive'}</T>)}
          {h.period !== 'daily' ? <T v="small" muted>A week, month or year crossing a pause is neutral rather than scored as a shortened period.</T> : null}
        </Card> : null}
        <T v="label" muted style={{ marginTop: 14 }}>Notes</T>
        {notes.length === 0 ? <T v="body" muted>No notes yet. Add one from a habit's menu on Today.</T> : notes.map(l => (
          <Card key={l.id} style={{ padding: 14 }}><T v="small" muted>{prettyDate(l.date)}</T><T v="body" style={{ marginTop: 2 }}>{l.note}</T></Card>
        ))}
        <View style={{ gap: 10, marginTop: 20 }}>
          <Button label={h.archived ? 'Restore habit' : 'Archive'} icon="archive" variant="soft" onPress={() => act(() => archiveHabit(h.id, !h.archived), !h.archived)} />
          <Button label="Delete habit" icon="trash-2" variant="danger" onPress={() => Alert.alert('Delete habit?', 'It and all its history will be removed permanently.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => void act(() => deleteHabit(h.id), true) }])} />
        </View>
      </ScrollView>
    </View>
  );
}
