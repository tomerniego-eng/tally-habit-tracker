import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Habit } from '@/lib/types';
import { useHabits } from '@/contexts/HabitContext';
import { useColors } from '@/hooks/useColors';
import { Button, DAY_NAMES, T, Tap, errMsg, fmt, prettyDate } from '@/components/ui';
import { Panel } from '@/components/report/shared';

function Explain({ title, children, testID }: { title: string; children: React.ReactNode; testID: string }) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ borderRadius: 16, backgroundColor: c.secondary, overflow: 'hidden' }} testID={testID}>
      <Tap onPress={() => setOpen(o => !o)} testID={`${testID}-toggle`} accessibilityRole="button" accessibilityState={{ expanded: open }} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14 }}>
        <Feather name="help-circle" size={16} color={c.mutedForeground} />
        <T v="small" style={{ flex: 1 }}>{title}</T>
        <Feather name={open ? 'chevron-up' : 'chevron-down'} size={16} color={c.mutedForeground} />
      </Tap>
      {open ? <View style={{ paddingHorizontal: 14, paddingBottom: 14, gap: 8 }}>{children}</View> : null}
    </View>
  );
}

const P = ({ children }: { children: React.ReactNode }) => <T v="small" muted style={{ fontSize: 12.5, lineHeight: 18 }}>{children}</T>;

export function OverviewExplain() {
  return (
    <Explain title="How these numbers are counted" testID="overview-explain">
      <P>The heatmap, calendar and trend include goal habits and scheduled quit check-ins. Off-days don’t count. An unchecked day means unconfirmed, not a recorded relapse.</P>
      <P>Example: completing 2 goals and 1 quit check-in out of 4 scored items gives 75%.</P>
    </Explain>
  );
}

export function HabitExplain({ habit }: { habit: Habit }) {
  return (
    <Explain title="How this habit is scored" testID="habit-explain">
      <P>Each goal period is scored once: a day, a week, a month or a year depending on this habit&apos;s goal. Logging three times in a day is still one daily period.</P>
      <P>{habit.type === 'limit' ? 'A limit goal counts as completed only after its period ends within the limit. An ended period over the limit is scored as not completed.' : 'A period you have already reached the goal in can count before it ends.'} An unfinished period that is not yet met is left out, so Today so far never counts as a miss. Skipped and paused periods are also left out.</P>
      <P>Example: 3 of 4 scored periods met is 75%. The rate only covers finished periods plus any already-reached ones.</P>
      <P>The calendars show each day&apos;s status. Totals are logged amounts, not scores.</P>
    </Explain>
  );
}

const PER: Record<string, string> = { daily: 'day', weekly: 'week', monthly: 'month', yearly: 'year' };

export function AboutHabit({ habit }: { habit: Habit }) {
  const { logs } = useHabits();
  const [all, setAll] = useState(false);
  const notes = useMemo(() => logs.filter(l => l.habitId === habit.id && l.note).sort((a, b) => (a.date < b.date ? 1 : a.createdAt < b.createdAt ? 1 : -1)), [logs, habit.id]);
  const kind = habit.type === 'measure' ? 'Measure (readings, no goal)' : habit.type === 'limit' ? 'Limit (stay at or under)' : 'Build (reach or exceed)';
  const goal = habit.type === 'measure' ? `Measured in ${habit.unit}` : `${fmt(habit.target)} ${habit.unit} per ${PER[habit.period] ?? habit.period}${habit.period === 'daily' && habit.days.length > 0 && habit.days.length < 7 ? ` on ${[...habit.days].sort((a, b) => a - b).map(d => DAY_NAMES[d].slice(0, 3)).join(', ')}` : ''}`;
  const shown = all ? notes : notes.slice(0, 3);
  const Row = ({ k, v }: { k: string; v: string }) => <View style={{ gap: 1 }}><T v="label" muted style={{ fontSize: 10.5 }}>{k}</T><T v="small">{v}</T></View>;
  return (
    <Panel title="About this habit" sub="Details as saved">
      <View style={{ gap: 10 }} testID="habit-about">
        <Row k="Type" v={kind} />
        <Row k="Goal" v={goal} />
        <Row k="Started" v={prettyDate(habit.startDate)} />
        {habit.why ? <Row k="Why" v={habit.why} /> : null}
        {habit.inactivePeriods?.length ? (
          <View style={{ gap: 2 }}>
            <T v="label" muted style={{ fontSize: 10.5 }}>Inactive periods</T>
            {habit.inactivePeriods.map((r, i) => <T key={`${r.start}-${i}`} v="small">{r.reason === 'archive' ? 'Archived' : 'Paused'} {prettyDate(r.start)} to {r.end ? `restored ${prettyDate(r.end)}` : 'still inactive'}</T>)}
            {habit.period !== 'daily' ? <P>A week, month or year crossing a pause is left out rather than scored as a shortened period.</P> : null}
          </View>
        ) : null}
      </View>
      <View style={{ gap: 8 }} testID="habit-notes">
        <T v="label" muted style={{ fontSize: 10.5 }}>Saved notes ({notes.length})</T>
        {notes.length === 0 ? <P>No notes yet. Add one from a habit&apos;s menu on Today.</P> : shown.map(l => (
          <View key={l.id} style={{ gap: 2 }}><T v="small" muted style={{ fontSize: 11.5 }}>{prettyDate(l.date)}</T><T v="small">{l.note}</T></View>
        ))}
        {notes.length > 3 ? <Button label={all ? 'Show fewer notes' : `Show all ${notes.length} notes`} variant="ghost" onPress={() => setAll(a => !a)} testID="habit-notes-toggle" /> : null}
      </View>
    </Panel>
  );
}

export function ManageHabit({ habit, onDeleted }: { habit: Habit; onDeleted: () => void }) {
  const c = useColors();
  const { logs, archiveHabit, deleteHabit } = useHabits();
  const [confirm, setConfirm] = useState<null | 'archive' | 'delete'>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const count = logs.filter(l => l.habitId === habit.id).length;
  const run = async (fn: () => Promise<void>, after?: () => void) => {
    setBusy(true); setErr(null);
    try { await fn(); setConfirm(null); after?.(); } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };
  const box = { padding: 14, borderRadius: 16, gap: 10, backgroundColor: c.secondary } as const;
  return (
    <Panel title="Manage" sub={habit.archived ? 'Archived habits keep their records.' : 'Archiving keeps every record and hides the habit from Today.'}>
      {confirm === 'delete' ? (
        <View style={[box, { borderWidth: 1, borderColor: c.destructive }]} testID="delete-confirm">
          <T v="h3">Delete {habit.name} permanently?</T>
          <T v="small" muted>This removes the habit, its {count} logged {count === 1 ? 'entry' : 'entries'} (amounts, skips and notes) and its reminders. It cannot be undone.</T>
          <Button label={busy ? 'Deleting…' : 'Delete permanently'} icon="trash-2" variant="danger" disabled={busy} onPress={() => void run(() => deleteHabit(habit.id), onDeleted)} testID="delete-confirm-yes" />
          <Button label="Cancel" variant="soft" disabled={busy} onPress={() => { setConfirm(null); setErr(null); }} testID="delete-confirm-cancel" />
        </View>
      ) : confirm === 'archive' ? (
        <View style={box} testID="archive-confirm">
          <T v="h3">Archive {habit.name}?</T>
          <T v="small" muted>It leaves Today but all its logs stay. You can still open its report and restore it later.</T>
          <Button label={busy ? 'Archiving…' : 'Archive'} icon="archive" disabled={busy} onPress={() => void run(() => archiveHabit(habit.id, true))} testID="archive-confirm-yes" />
          <Button label="Cancel" variant="soft" disabled={busy} onPress={() => { setConfirm(null); setErr(null); }} testID="archive-confirm-cancel" />
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          {habit.archived
            ? <Button label={busy ? 'Restoring…' : 'Restore habit'} icon="rotate-ccw" variant="soft" disabled={busy} onPress={() => void run(() => archiveHabit(habit.id, false))} testID="report-restore-habit" />
            : <Button label="Archive habit" icon="archive" variant="soft" onPress={() => { setErr(null); setConfirm('archive'); }} testID="report-archive-habit" />}
          <Button label="Delete habit" icon="trash-2" variant="danger" onPress={() => { setErr(null); setConfirm('delete'); }} testID="report-delete-habit" />
        </View>
      )}
      {err ? <T v="small" color={c.destructive} testID="manage-error" accessibilityRole="alert">Could not save: {err}</T> : null}
    </Panel>
  );
}
