import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Alert } from '@/lib/alerts';
import { useHabits } from '@/contexts/HabitContext';
import { useColors } from '@/hooks/useColors';
import { Button, Card, Chip, ScreenHeader, T, Tap, errMsg, prettyDate, useBottom } from '@/components/ui';
import { DateTimeField } from '@/components/quit/DateTimeField';
import { dateKey } from '@/lib/calculations';
import { Notice } from '@/components/phase5/Rows';
import { Feather } from '@expo/vector-icons';

export default function VacationScreen() {
  const c = useColors();
  const bottom = useBottom();
  const { habits, vacations, saveVacation, deleteVacation } = useHabits();
  const today = dateKey(new Date());
  const active = useMemo(() => habits.filter(h => !h.archived), [habits]);
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(today);
  const [all, setAll] = useState(true);
  const [sel, setSel] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toggle = (id: string) => setSel(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]));
  const ids = all ? active.map(h => h.id) : sel;
  const nameOf = (id: string) => habits.find(h => h.id === id)?.name ?? 'Deleted habit';
  const sorted = [...vacations].sort((a, b) => a.start.localeCompare(b.start));
  const groups = [
    { k: 'Current', items: sorted.filter(v => v.start <= today && v.end >= today) },
    { k: 'Scheduled', items: sorted.filter(v => v.start > today) },
    { k: 'Past', items: sorted.filter(v => v.end < today).reverse() },
  ];
  async function save() {
    setError(null);
    if (end < start) { setError('The end date must be on or after the start date.'); return; }
    if (!ids.length) { setError('Choose at least one habit.'); return; }
    setBusy(true);
    try { await saveVacation({ start, end, habitIds: ids }); setSel([]); }
    catch (e) { setError(errMsg(e)); }
    finally { setBusy(false); }
  }
  function remove(id: string, label: string) {
    Alert.alert('Remove this pause?', `${label}. Those days will count toward the habits again.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => deleteVacation(id).catch(e => Alert.alert('Could not remove', errMsg(e))) },
    ]);
  }
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title="Pause habits" />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: bottom + 60, gap: 16 }} keyboardShouldPersistTaps="handled">
        <Notice>A pause covers every calendar day from the start date to the end date, both included. Paused days are not counted as missed. A week, month or year that is only partly paused is neutral: it does not break a streak or count as a failure. Quit counters keep running.</Notice>
        <Card style={{ gap: 12 }}>
          <T v="label" muted>New pause</T>
          <T v="h3">From</T>
          <DateTimeField mode="date" value={start} onChange={v => { setStart(v); if (end < v) setEnd(v); }} testID="vacation-start" />
          <T v="h3">Until (included)</T>
          <DateTimeField mode="date" value={end} minimumDate={start} onChange={setEnd} testID="vacation-end" />
          <T v="h3">Habits</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Chip label="All current habits" selected={all} onPress={() => setAll(true)} />
            <Chip label="Selected habits" selected={!all} onPress={() => setAll(false)} />
          </View>
          {!all ? (active.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {active.map(h => <Chip key={h.id} label={h.name} selected={sel.includes(h.id)} onPress={() => toggle(h.id)} color={h.color} />)}
          </View> : <T v="small" muted>No habits yet.</T>) : <T v="small" muted>{active.length} habit{active.length === 1 ? '' : 's'} will be paused.</T>}
          {error ? <Notice tone="error">{error}</Notice> : null}
          <Button label={busy ? 'Saving' : 'Save pause'} icon="pause" onPress={() => void save()} disabled={busy || !ids.length} testID="vacation-save" />
        </Card>
        {vacations.length === 0 ? <Card><T v="h3">No pauses</T><T v="small" muted>Scheduled and current pauses will be listed here.</T></Card> : groups.filter(g => g.items.length).map(g => (
          <View key={g.k} style={{ gap: 8 }}>
            <T v="label" muted style={{ marginLeft: 4 }}>{g.k}</T>
            {g.items.map(v => {
              const label = v.start === v.end ? prettyDate(v.start) : `${prettyDate(v.start)} to ${prettyDate(v.end)}`;
              const names = v.habitIds.map(nameOf);
              return (
                <Card key={v.id} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <T v="h3">{label}</T>
                    <T v="small" muted>{names.length > 4 ? `${names.slice(0, 4).join(', ')} and ${names.length - 4} more` : names.join(', ')}</T>
                  </View>
                  <View><Tap onPress={() => remove(v.id, label)} accessibilityRole="button" accessibilityLabel={`Remove pause ${label}`} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                    <Feather name="trash-2" size={19} color={c.destructive} />
                  </Tap></View>
                </Card>
              );
            })}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
