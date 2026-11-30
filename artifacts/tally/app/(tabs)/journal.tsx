import React, { useMemo, useState } from 'react';
import { Alert, Image, ScrollView, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useHabits } from '@/contexts/HabitContext';
import { JournalItem, dailyMoodSummaries, filterJournal, journalTimeline, moodComparisons } from '@/lib/journal';
import { MoodEntry } from '@/lib/journalTypes';
import { dateKey } from '@/lib/calculations';
import { useColors } from '@/hooks/useColors';
import { Button, Card, IconButton, Skeleton, T, Tap, errMsg, prettyDate, useTop } from '@/components/ui';
import { MoodEditor } from '@/components/journal/MoodEditor';
import { MOODS, moodFor, timeOf } from '@/components/journal/mood';
import { MoodFace } from '@/components/journal/MoodFace';
import { JournalFilters, JournalViewNav } from '@/components/journal/JournalNav';
import { MonthGrid } from '@/components/report/charts';
import { MONTH_NAMES } from '@/components/report/shared';

type View_ = 'timeline' | 'calendar' | 'insights';
const KIND_ICON = { mood: 'smile', habit: 'check-circle', quit: 'slash' } as const;

export default function Journal() {
  const c = useColors();
  const top = useTop();
  const ctx = useHabits();
  const { ready, today, journal, toggleJournalBookmark, habits } = ctx;
  const [view, setView] = useState<View_>('timeline');
  const [query, setQuery] = useState('');
  const [sourceId, setSourceId] = useState('');
  const [tag, setTag] = useState('');
  const [bm, setBm] = useState(false);
  const [editing, setEditing] = useState<MoodEntry | null>(null);
  const [open, setOpen] = useState(false);
  const [startDate, setStartDate] = useState(today);
  const [err, setErr] = useState('');
  const [busyKey, setBusyKey] = useState('');

  const entries = journal?.entries ?? [];
  const items = useMemo(() => journalTimeline(ctx), [ctx.habits, ctx.logs, ctx.quit, ctx.journal]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = useMemo(() => filterJournal(items, { query, sourceId: sourceId || undefined, tag: tag || undefined, bookmarkedOnly: bm }), [items, query, sourceId, tag, bm]);
  const sources = useMemo(() => { const m = new Map<string, string>(); items.forEach(i => { if (i.sourceId && !m.has(i.sourceId)) m.set(i.sourceId, i.title); }); return [...m.entries()]; }, [items]);
  const tags = useMemo(() => [...new Set(items.flatMap(i => i.tags))].sort(), [items]);
  const filtered = !!(query || sourceId || tag || bm);

  const openNew = (d = today) => { setEditing(null); setStartDate(d); setOpen(true); };
  const run = async (key: string, fn: () => Promise<void>) => {
    if (busyKey) return; setBusyKey(key); setErr('');
    try { await fn(); } catch (e) { setErr(errMsg(e)); Alert.alert('Could not save', errMsg(e)); } finally { setBusyKey(''); }
  };
  const openItem = (i: JournalItem) => {
    if (i.kind === 'mood') { const e = entries.find(x => x.id === i.entryId); if (e) { setEditing(e); setStartDate(e.date); setOpen(true); } }
    else if (i.kind === 'habit') router.push(`/habit/${i.sourceId}?date=${i.date}` as never);
  };
  const todayEntries = entries.filter(e => e.date === today);
  const todayEntry = todayEntries.slice().sort((a, b) => b.createdAt - a.createdAt)[0];
  const clearAll = () => { setQuery(''); setSourceId(''); setTag(''); setBm(false); };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: top + 12, paddingHorizontal: 20, paddingBottom: 130, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <T v="title" style={{ flex: 1 }}>Journal</T>
          <IconButton name="plus-circle" size={26} color={c.primary} onPress={() => openNew()} testID="journal-new" label="New entry" />
        </View>
        {!ready ? <><Skeleton h={90} /><Skeleton h={120} /></> : (
          <>
            <Tap onPress={() => openNew()} testID="journal-today-card" style={{ padding: 16, borderRadius: 24, backgroundColor: todayEntry ? moodFor(todayEntry.mood).color + '24' : c.accent, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <MoodFace mood={todayEntry ? todayEntry.mood : 4} size={34} />
              <View style={{ flex: 1 }}>
                <T v="h3" color={todayEntry ? c.foreground : c.accentForeground}>{todayEntry ? `Today: ${todayEntries.length} check-in${todayEntries.length === 1 ? '' : 's'}` : 'How is today going?'}</T>
                <T v="small" muted={!!todayEntry} color={todayEntry ? undefined : c.accentForeground}>{todayEntry ? `Latest ${moodFor(todayEntry.mood).label} at ${timeOf(todayEntry.createdAt)}. Tap to add another.` : 'Log a mood in a few seconds'}</T>
              </View>
              <Feather name="plus" size={18} color={c.mutedForeground} />
            </Tap>
            <JournalViewNav options={[{ k: 'timeline' as const, label: 'Timeline', icon: 'list' }, { k: 'calendar' as const, label: 'Moods', icon: 'calendar' }, { k: 'insights' as const, label: 'Insights', icon: 'bar-chart-2' }]} value={view} onChange={setView} />
            {err ? <T v="small" color={c.destructive} testID="journal-error">{err}</T> : null}

            {view === 'timeline' ? (
              <>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 46, borderRadius: 16, paddingHorizontal: 14, backgroundColor: c.card, borderWidth: 1, borderColor: c.border }}>
                  <Feather name="search" size={16} color={c.mutedForeground} />
                  <TextInput value={query} onChangeText={setQuery} placeholder="Search notes, tags, habits" placeholderTextColor={c.mutedForeground} testID="journal-search" style={{ flex: 1, fontSize: 15, fontFamily: 'Inter_400Regular', color: c.foreground }} />
                  {query ? <Tap onPress={() => setQuery('')} testID="journal-search-clear"><Feather name="x" size={16} color={c.mutedForeground} /></Tap> : null}
                </View>
                <JournalFilters saved={bm} onSaved={() => setBm(!bm)} count={[query, sourceId, tag].filter(Boolean).length + (bm ? 1 : 0)} onClear={clearAll}
                  groups={[{ title: 'Source', items: sources.map(([id, n]) => ({ id, label: n })), value: sourceId, onChange: setSourceId, prefix: 'journal-filter-source' }, { title: 'Tag', items: tags.map(t => ({ id: t, label: `#${t}` })), value: tag, onChange: setTag, prefix: 'journal-filter-tag' }]} />
                {shown.length === 0 ? (
                  <View style={{ alignItems: 'center', gap: 8, padding: 36 }} testID="journal-empty">
                    <Feather name="book-open" size={28} color={c.mutedForeground} />
                    <T v="h3">{filtered ? 'Nothing matches' : 'Your journal is empty'}</T>
                    <T v="small" muted style={{ textAlign: 'center' }}>{filtered ? 'Try clearing a filter or search.' : 'Log a mood, or add a note to a habit. Both land here on their day.'}</T>
                    {filtered ? <Button label="Clear filters" variant="soft" onPress={clearAll} testID="journal-clear" /> : <Button label="Add first entry" icon="plus" onPress={() => openNew()} />}
                  </View>
                ) : shown.map((i, idx) => {
                  const m = i.mood ? moodFor(i.mood as number | 'mixed') : null;
                  const showDate = idx === 0 || shown[idx - 1].date !== i.date;
                  const h = i.kind === 'habit' ? habits.find(x => x.id === i.sourceId) : undefined;
                  return (
                    <View key={i.key} style={{ gap: 8 }}>
                      {showDate ? <T v="label" muted style={{ marginTop: 6 }}>{prettyDate(i.date)}</T> : null}
                      <Card style={{ padding: 14, gap: 8 }} testID={`journal-item-${i.key}`}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                          <Tap onPress={() => openItem(i)} disabled={i.kind === 'quit'} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                            <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: (m?.color ?? h?.color ?? c.primary) + '2A', alignItems: 'center', justifyContent: 'center' }}>
                              {m ? <MoodFace mood={i.mood as number | 'mixed'} size={20} /> : h ? <Text style={{ fontSize: 18 }}>{h.icon}</Text> : <Feather name={KIND_ICON[i.kind]} size={17} color={c.primary} />}
                            </View>
                            <View style={{ flex: 1 }}>
                              <T v="h3" numberOfLines={1}>{m ? m.label : i.title}</T>
                              <T v="small" muted style={{ fontSize: 12 }}>{i.kind === 'mood' ? `Mood check-in · ${timeOf(i.createdAt)}` : i.kind === 'habit' ? 'Habit note' : 'Quit check-in note'}{m ? '' : ''}</T>
                            </View>
                          </Tap>
                          <IconButton name="bookmark" size={19} color={i.bookmarked ? c.warning : c.mutedForeground} testID={`journal-bookmark-${i.key}`} label={i.bookmarked ? 'Remove bookmark' : 'Bookmark'}
                            onPress={() => void run(i.key, () => toggleJournalBookmark(i.key))} />
                        </View>
                        {i.note ? <T v="body" style={{ lineHeight: 21 }}>{i.note}</T> : null}
                        {i.photo ? <Image source={{ uri: i.photo }} style={{ width: '100%', height: 150, borderRadius: 14, backgroundColor: c.muted }} /> : null}
                        {i.tags.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{i.tags.map(t => <View key={t} style={{ paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, backgroundColor: c.secondary }}><T v="small" muted style={{ fontSize: 11.5 }}>#{t}</T></View>)}</View> : null}
                      </Card>
                    </View>
                  );
                })}
              </>
            ) : view === 'calendar' ? <MoodCalendar entries={entries} today={today} onOpen={openNew} onEdit={e => { setEditing(e); setStartDate(e.date); setOpen(true); }} /> : <Insights />}

          </>
        )}
      </ScrollView>
      <MoodEditor visible={open} entry={editing} startDate={startDate} onClose={() => setOpen(false)} />
    </View>
  );
}

function MoodCalendar({ entries, today, onOpen, onEdit }: { entries: MoodEntry[]; today: string; onOpen: (d: string) => void; onEdit: (e: MoodEntry) => void }) {
  const c = useColors();
  const { settings } = useHabits();
  const [ym, setYm] = useState({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 });
  const [sel, setSel] = useState<string | null>(null);
  const cells = useMemo(() => {
    const out: Record<string, { date: string; fill: string; border: string }> = {};
    dailyMoodSummaries(entries).forEach(d => { const col = d.mixed || d.mood === null ? moodFor('mixed').color : moodFor(d.mood).color; out[d.date] = { date: d.date, fill: col, border: col }; });
    return out;
  }, [entries]);
  const atMax = ym.y > Number(today.slice(0, 4)) || (ym.y === Number(today.slice(0, 4)) && ym.m >= Number(today.slice(5, 7)) - 1);
  const shift = (n: number) => setYm(p => { const d = new Date(p.y, p.m + n, 1, 12); return { y: d.getFullYear(), m: d.getMonth() }; });
  const selEntries = sel ? entries.filter(e => e.date === sel).sort((a, b) => a.createdAt - b.createdAt) : [];
  void dateKey;
  return (
    <Card style={{ gap: 10 }} testID="mood-calendar">
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton name="chevron-left" onPress={() => shift(-1)} testID="mood-cal-prev" label="Previous month" />
        <T v="h3" style={{ flex: 1, textAlign: 'center' }}>{MONTH_NAMES[ym.m]} {ym.y}</T>
        <View style={{ opacity: atMax ? 0.3 : 1 }} pointerEvents={atMax ? 'none' : 'auto'}><IconButton name="chevron-right" onPress={() => shift(1)} testID="mood-cal-next" label="Next month" /></View>
      </View>
      <MonthGrid year={ym.y} month={ym.m} cells={cells} weekStartsOn={settings.weekStartsOn} today={today} selected={sel} onSelect={setSel} color={c.primary} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }} testID="mood-legend">
        {MOODS.map(m => <View key={m.v} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: m.color }} /><T v="small" muted style={{ fontSize: 11.5 }}>{m.label}</T></View>)}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><View style={{ width: 12, height: 12, borderRadius: 6, borderWidth: 1, borderColor: c.border }} /><T v="small" muted style={{ fontSize: 11.5 }}>No entry</T></View>
      </View>
      {sel ? (
        selEntries.length ? [...selEntries.map(e => (
          <Tap key={e.id} onPress={() => onEdit(e)} style={{ padding: 12, borderRadius: 14, backgroundColor: c.secondary, flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            <MoodFace mood={e.mood} size={24} />
            <View style={{ flex: 1 }}><T v="small">{prettyDate(e.date)} · {timeOf(e.createdAt)} · {moodFor(e.mood).label}</T>{e.note ? <T v="small" muted numberOfLines={2}>{e.note}</T> : null}</View>
          </Tap>
        )), <Button key="add" label={`Add check-in for ${prettyDate(sel)}`} icon="plus" variant="soft" onPress={() => onOpen(sel)} testID="mood-cal-add" />] : <Button label={`Log ${prettyDate(sel)}`} icon="plus" variant="soft" onPress={() => onOpen(sel)} testID="mood-cal-add" />
      ) : <T v="small" muted>Tap a day to open it.</T>}
    </Card>
  );
}

function Insights() {
  const c = useColors();
  const ctx = useHabits();
  const { today, habits } = ctx;
  const rows = useMemo(() => moodComparisons(ctx, today), [ctx.habits, ctx.logs, ctx.journal, ctx.settings, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = dailyMoodSummaries(ctx.journal?.entries ?? []).filter(d => d.mood !== null).length;
  const MIN = 5;
  return (
    <View style={{ gap: 12 }} testID="mood-insights">
      <Card style={{ backgroundColor: c.accent, borderColor: 'transparent' }}>
        <T v="small" color={c.accentForeground}>These show an association between a habit being done and the mood you logged that day. They do not show that one causes the other.</T>
      </Card>
      {total < MIN ? (
        <View style={{ alignItems: 'center', gap: 8, padding: 30 }}>
          <Feather name="bar-chart" size={26} color={c.mutedForeground} />
          <T v="h3">Not enough entries yet</T>
          <T v="small" muted style={{ textAlign: 'center' }}>You have {total} scored {total === 1 ? 'day' : 'days'} (scored check-ins are averaged per day; Mixed-only days are not scored). Comparisons appear once a habit has at least {MIN} days on each side.</T>
        </View>
      ) : rows.map(r => {
        const h = habits.find(x => x.id === r.habitId);
        const enough = r.completedDays >= MIN && r.otherDays >= MIN && r.completedAverage !== null && r.otherAverage !== null;
        return (
          <Card key={r.habitId} style={{ gap: 8 }} testID={`insight-${r.habitId}`}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Text style={{ fontSize: 20 }}>{h?.icon}</Text><T v="h3" style={{ flex: 1 }} numberOfLines={1}>{r.name}</T></View>
            {enough ? (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Avg label="Habit done" avg={r.completedAverage!} n={r.completedDays} />
                <Avg label="Not done" avg={r.otherAverage!} n={r.otherDays} />
              </View>
            ) : <T v="small" muted>Insufficient data: {r.completedDays} days done, {r.otherDays} days not done. Needs {MIN} of each.</T>}
          </Card>
        );
      })}
    </View>
  );
}
function Avg({ label, avg, n }: { label: string; avg: number; n: number }) {
  const c = useColors();
  const m = moodFor(avg);
  return (
    <View style={{ flex: 1, padding: 12, borderRadius: 16, backgroundColor: c.secondary }}>
      <T v="label" muted style={{ fontSize: 10.5 }}>{label}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}><MoodFace mood={avg} size={22} /><T v="h2">{avg.toFixed(1)}</T></View>
      <T v="small" muted style={{ fontSize: 11.5 }}>avg of {n} days</T>
    </View>
  );
}
