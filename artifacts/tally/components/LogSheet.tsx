import React, { useEffect, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useHabits } from '@/contexts/HabitContext';
import { getProgress } from '@/lib/calculations';
import { timeUnit } from '@/lib/phase2';
import { useColors } from '@/hooks/useColors';
import { Button, T, Tap, errMsg, fmt, haptic, prettyDate, useBottom } from '@/components/ui';
import { describe } from '@/components/HabitRow';
import { MeasureLog } from '@/components/report/MeasureLog';

export function LogSheet({ habitId, date, onClose }: { habitId: string | null; date: string; onClose: () => void }) {
  const c = useColors();
  const bottom = useBottom();
  const { timer, habits, logs, settings, today, logAmount, addNote, setSkipped, archiveHabit, deleteHabit } = useHabits();
  const habit = habits.find(h => h.id === habitId) ?? null;
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [useAsTapAmount, setUseAsTapAmount] = useState(true);
  useEffect(() => {
    if (habit) { setAmount(fmt(habit.increment)); setNote(''); setUseAsTapAmount(true); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [habitId, date]);
  const future = date > today;
  const p = habit ? getProgress(habit, logs, date, today, settings) : null;
  const dayLogs = habit ? logs.filter(l => l.habitId === habit.id && l.date === date) : [];
  const dayTotal = dayLogs.reduce((s, l) => s + l.amount, 0);

  async function run(fn: () => Promise<void>, close = false, kind: 'tap' | 'success' = 'tap') {
    if (busy) return; setBusy(true);
    try { await fn(); haptic(settings.haptics, kind); if (close) onClose(); } catch (e) { haptic(settings.haptics, 'warn'); Alert.alert('Could not save', errMsg(e)); } finally { setBusy(false); }
  }
  const num = () => { const n = Number(amount.replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : null; };
  const go = (path: string) => { onClose(); setTimeout(() => router.push(path as never), 60); };

  if (!habit || !p) return <Modal visible={false} transparent />;
  const { main, sub } = describe(habit, p);
  const Row = ({ icon, label, onPress, danger, disabled }: { icon: keyof typeof Feather.glyphMap; label: string; onPress: () => void; danger?: boolean; disabled?: boolean }) => (
    <Tap onPress={onPress} disabled={disabled} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 13, opacity: disabled ? 0.4 : 1 }}>
      <Feather name={icon} size={19} color={danger ? c.destructive : c.foreground} />
      <T v="h3" color={danger ? c.destructive : c.foreground}>{label}</T>
    </Tap>
  );
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#0008' }} onPress={onClose} />
        <View style={{ maxHeight: '88%', backgroundColor: c.background, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingTop: 10 }}>
          <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: c.border, marginBottom: 12 }} />
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: bottom + 24 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: habit.color + '30', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 28 }}>{habit.icon}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <T v="h2" numberOfLines={1}>{habit.name}</T>
                <T v="small" muted>{prettyDate(date)}</T>
              </View>
              <Tap onPress={onClose} hitSlop={10}><Feather name="x" size={22} color={c.mutedForeground} /></Tap>
            </View>
            <T v="small" muted style={{ marginTop: 10 }}>{main} · {sub}</T>
            {habit.why ? <T v="body" muted style={{ marginTop: 8, fontStyle: 'italic' }}>"{habit.why}"</T> : null}

            {future ? (
              <View style={{ marginTop: 16, padding: 14, borderRadius: 16, backgroundColor: c.accent }}>
                <T v="small" color={c.accentForeground}>This day hasn't happened yet, so it can't be logged.</T>
              </View>
            ) : habit.type === 'measure' ? (
              <MeasureLog habit={habit} date={date} busy={busy} onSave={(v, n) => void run(() => logAmount(habit.id, date, v, n, false), true, 'success')} />
            ) : (
              <>
                <T v="label" muted style={{ marginTop: 22, marginBottom: 8 }}>Log an amount ({habit.unit})</T>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Tap onPress={() => { const n = Math.max(habit.increment, (num() ?? habit.increment) - habit.increment); setAmount(fmt(n)); haptic(settings.haptics, 'select'); }} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c.secondary, alignItems: 'center', justifyContent: 'center' }}>
                    <Feather name="minus" size={20} color={c.foreground} />
                  </Tap>
                  <TextInput value={amount} onChangeText={setAmount} keyboardType="decimal-pad" testID="log-amount" selectTextOnFocus
                    style={{ flex: 1, height: 48, borderRadius: 16, backgroundColor: c.card, borderWidth: 1, borderColor: c.border, textAlign: 'center', fontSize: 20, fontFamily: 'Inter_600SemiBold', color: c.foreground }} />
                  <Tap onPress={() => { setAmount(fmt((num() ?? 0) + habit.increment)); haptic(settings.haptics, 'select'); }} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c.secondary, alignItems: 'center', justifyContent: 'center' }}>
                    <Feather name="plus" size={20} color={c.foreground} />
                  </Tap>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 }}>
                  <View style={{ flex: 1 }}>
                    <T v="h3">Save amount for quick-add</T>
                    <T v="small" muted>{useAsTapAmount ? 'Applies to Add only. Subtract is a one-off correction.' : 'Add once; keep your quick-add amount. Subtract is a one-off correction.'}</T>
                  </View>
                  <Switch value={useAsTapAmount} onValueChange={setUseAsTapAmount} trackColor={{ true: habit.color, false: c.border }} accessibilityLabel="Save Add amount for future quick-add taps" testID="use-as-tap-amount" />
                </View>
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                  <Button label="Add" icon="plus" tint={habit.color} style={{ flex: 1 }} disabled={busy || num() === null} testID="log-add"
                    onPress={() => { const n = num()!; const done = habit.type === 'build' && !p.successful && p.total + n >= habit.target; void run(() => logAmount(habit.id, date, n, '', useAsTapAmount), true, done ? 'success' : 'tap'); }} />
                  <Button label="Subtract" icon="minus" variant="soft" style={{ flex: 1 }} disabled={busy || num() === null || dayTotal <= 0} testID="log-sub"
                    onPress={() => void run(() => logAmount(habit.id, date, -num()!, '', false), true)} />
                </View>
                {dayTotal > 0 ? <T v="small" muted style={{ marginTop: 8 }}>Logged on this day: {fmt(dayTotal)} {habit.unit}. Subtract is limited to that.</T> : null}

                <T v="label" muted style={{ marginTop: 22, marginBottom: 8 }}>Note for this day</T>
                <TextInput value={note} onChangeText={setNote} placeholder="How did it go?" placeholderTextColor={c.mutedForeground} multiline testID="log-note"
                  style={{ minHeight: 72, borderRadius: 16, backgroundColor: c.card, borderWidth: 1, borderColor: c.border, padding: 14, fontSize: 15, fontFamily: 'Inter_400Regular', color: c.foreground, textAlignVertical: 'top' }} />
                <Button label="Save note" icon="edit-3" variant="soft" style={{ marginTop: 10 }} disabled={busy || !note.trim()} onPress={() => void run(() => addNote(habit.id, date, note.trim()), true)} />
              </>
            )}

            <View style={{ height: 1, backgroundColor: c.border, marginVertical: 14 }} />
            {!future && habit.type !== 'measure' ? (
              <Row icon={p.skipped ? 'rotate-ccw' : 'skip-forward'} label={p.skipped ? 'Unskip this period' : `Skip this ${habit.period === 'daily' ? 'day' : habit.period.replace('ly', '')}`}
                onPress={() => void run(() => setSkipped(habit.id, date, !p.skipped), true)} />
            ) : null}
            {!future && timeUnit(habit.unit) ? (
              <Row icon="clock" label={timer ? (timer.habitId === habit.id ? 'Open active timer' : 'Another timer is active') : 'Start a timer'}
                disabled={!!timer && timer.habitId !== habit.id} onPress={() => go(timer ? '/timer' : `/timer?habitId=${habit.id}&date=${date}`)} />
            ) : null}
            <Row icon="bell" label="Reminders" onPress={() => go(`/habit/reminders?habitId=${habit.id}`)} />
            <Row icon="bar-chart-2" label="Details and stats" onPress={() => go(`/habit/${habit.id}?date=${date}`)} />
            <Row icon="edit-2" label="Edit habit" onPress={() => go(`/habit/edit?id=${habit.id}`)} />
            <Row icon="archive" label={habit.archived ? 'Restore habit' : 'Archive'} onPress={() => Alert.alert(habit.archived ? 'Restore habit?' : 'Archive habit?', habit.archived ? 'The habit becomes active today. Its paused dates stay neutral.' : `${habit.name} will be inactive from today. Earlier history stays visible. Restore it in Settings.`, [{ text: 'Cancel', style: 'cancel' }, { text: habit.archived ? 'Restore' : 'Archive', onPress: () => void run(() => archiveHabit(habit.id, !habit.archived), true) }])} />
            <Row icon="trash-2" danger label="Delete" onPress={() => Alert.alert('Delete habit?', `${habit.name} and all its history will be removed permanently.`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => void run(() => deleteHabit(habit.id), true) }])} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
