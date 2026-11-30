import React, { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';
import { Alert } from '@/lib/alerts';
import { router, useLocalSearchParams } from 'expo-router';
import { useHabits } from '@/contexts/HabitContext';
import { useNotifications } from '@/contexts/NotificationContext';
import { timeUnit, timerAmount, timerElapsed } from '@/lib/phase2';
import { useColors } from '@/hooks/useColors';
import { Button, Chip, ScreenHeader, T, errMsg, haptic, useBottom } from '@/components/ui';
import { clock } from '@/components/ActiveTimerBanner';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';

const one = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v);

export default function TimerScreen() {
  const c = useColors();
  const bottom = useBottom();
  const params = useLocalSearchParams<{ habitId?: string; date?: string }>();
  const { timer, habits, settings, today, ready, startTimer, changeTimer, commitTimer } = useHabits();
  const { supported, status, enableNotifications } = useNotifications();
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<'stopwatch' | 'countdown'>('stopwatch');
  const [mins, setMins] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const running = timer?.state === 'running';
  const state = timer?.state;
  const id = timer?.id;

  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const i = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(i);
  }, [running]);
  useEffect(() => {
    if (timer && state === 'review') setAmount(String(timerAmount(timer, Date.now())));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, id]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  async function run(fn: () => Promise<void>, after?: () => void) {
    if (busy) return; setBusy(true);
    try { await fn(); haptic(settings.haptics, 'tap'); after?.(); } catch (e) { haptic(settings.haptics, 'warn'); Alert.alert('Timer', errMsg(e)); } finally { setBusy(false); }
  }

  const activeHabit = timer ? habits.find(h => h.id === timer.habitId) : habits.find(h => h.id === one(params.habitId));
  const alerts = () => (
    <View style={{ gap: 8 }}>
      {!supported ? <T v="small" muted>Countdown alerts are available in Expo Go on your phone, not in this browser preview.</T>
        : !settings.notifications || status.permission !== 'granted' ? (
          <>
            <T v="small" muted>Countdown alerts are off or need notification permission. The timer still works.</T>
            <Button label="Enable countdown alerts" variant="soft" icon="bell" disabled={busy}
              onPress={() => void run(async () => {
                if (!await enableNotifications()) Alert.alert('Permission needed', 'Allow notifications in Phone Settings to receive countdown alerts.');
              })} />
          </>
        ) : <T v="small" muted>A local notification will alert you when the countdown ends.</T>}
      {status.error ? <T v="small" color={c.destructive}>{status.error}</T> : null}
    </View>
  );
  const body = (children: React.ReactNode) => (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader left="close" title={activeHabit ? `${activeHabit.icon} ${activeHabit.name}` : 'Timer'} />
      {children}
    </View>
  );
  if (!ready) return body(<View style={{ padding: 24 }}><T muted>Opening your timer…</T></View>);

  if (!timer) {
    const habit = activeHabit;
    const date = one(params.date) ?? today;
    const unit = habit ? timeUnit(habit.unit) : null;
    if (!habit || !unit) return body(<View style={{ padding: 24, gap: 14 }}><T v="h3">No timer to show</T><T muted>Timers work for habits measured in minutes or hours. Open one from a habit's More menu.</T><Button label="Back to Today" variant="soft" onPress={close} /></View>);
    const def = Math.max(1, Math.round(habit.target * (unit === 'hours' ? 60 : 1))) || 20;
    const text = mins ?? String(def);
    const n = Number(text.replace(',', '.'));
    const valid = mode === 'stopwatch' || (Number.isFinite(n * 60000) && n > 0);
    return body(
      <KeyboardAwareScrollViewCompat bottomOffset={30} contentContainerStyle={{ padding: 24, paddingBottom: bottom + 24, gap: 18 }}>
        <T v="title">Start a timer</T>
        <T muted>Time is saved to {habit.name} in {unit} when you finish.</T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip label="Stopwatch" icon="play" selected={mode === 'stopwatch'} onPress={() => setMode('stopwatch')} />
          <Chip label="Countdown" icon="clock" selected={mode === 'countdown'} onPress={() => setMode('countdown')} />
        </View>
        {mode === 'countdown' ? (
          <View style={{ gap: 8 }}>
            <T v="label" muted>Minutes</T>
            <TextInput value={text} onChangeText={setMins} keyboardType="decimal-pad" selectTextOnFocus accessibilityLabel="Countdown minutes" testID="timer-minutes"
              style={{ height: 56, borderRadius: 16, backgroundColor: c.card, borderWidth: 1, borderColor: c.border, textAlign: 'center', fontSize: 26, fontFamily: 'Inter_700Bold', color: c.foreground }} />
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              {[5, 10, 25, 45, 60].map(m => <Chip key={m} label={`${m} min`} selected={n === m} onPress={() => setMins(String(m))} />)}
            </View>
          </View>
        ) : <T muted>Counts up until you finish. Pause any time.</T>}
        <Button label="Start" icon="play" disabled={busy || !valid} testID="timer-start"
          onPress={() => void run(() => startTimer(habit.id, date, mode, mode === 'countdown' ? n : undefined))} />
        <T v="small" muted>If you leave this screen the timer keeps going. Resume it from Today.</T>
        {mode === 'countdown' ? alerts() : null}
      </KeyboardAwareScrollViewCompat>
    );
  }

  const elapsed = timerElapsed(timer, running ? now : Date.now());
  const remaining = timer.durationMs - elapsed;
  const up = timer.mode === 'countdown' && remaining <= 0;
  const shown = timer.mode === 'countdown' ? remaining : elapsed;
  const discard = () => Alert.alert('Discard timer?', 'The time recorded so far will not be saved.', [{ text: 'Keep', style: 'cancel' }, { text: 'Discard', style: 'destructive', onPress: () => void run(() => changeTimer('discard'), close) }]);

  if (timer.state === 'review') {
    const n = Number(amount.replace(',', '.'));
    return body(
      <KeyboardAwareScrollViewCompat bottomOffset={30} contentContainerStyle={{ padding: 24, paddingBottom: bottom + 24, gap: 16 }}>
        <T v="title">Review</T>
        <T muted>Recorded {clock(timer.accumulatedMs)}. Adjust the amount if needed, then save.</T>
        <T v="label" muted>Amount ({timer.unit})</T>
        <TextInput value={amount} onChangeText={setAmount} keyboardType="decimal-pad" selectTextOnFocus testID="timer-amount"
          style={{ height: 60, borderRadius: 16, backgroundColor: c.card, borderWidth: 1, borderColor: c.border, textAlign: 'center', fontSize: 28, fontFamily: 'Inter_700Bold', color: c.foreground }} />
        <TextInput value={note} onChangeText={setNote} placeholder="Note (optional)" placeholderTextColor={c.mutedForeground} multiline
          style={{ minHeight: 72, borderRadius: 16, backgroundColor: c.card, borderWidth: 1, borderColor: c.border, padding: 14, fontSize: 15, color: c.foreground, textAlignVertical: 'top' }} />
        <Button label="Save to log" icon="check" disabled={busy || !(Number.isFinite(n) && n > 0)} testID="timer-save"
          onPress={() => void run(() => commitTimer(n, note), close)} />
        <Button label="Discard" variant="danger" icon="trash-2" disabled={busy} onPress={discard} />
      </KeyboardAwareScrollViewCompat>
    );
  }

  return body(
    <View style={{ flex: 1, paddingHorizontal: 24, paddingBottom: bottom + 24 }}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 }}>
        <T v="label" muted>{up ? 'Time is up' : timer.mode === 'countdown' ? 'Remaining' : 'Elapsed'}</T>
        <T v="h2" accessibilityLabel={`Time ${clock(shown)}`} testID="timer-clock"
          numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.35}
          style={{ width: '100%', textAlign: 'center', fontSize: 64, lineHeight: 80, fontFamily: 'Inter_700Bold', letterSpacing: -2, fontVariant: ['tabular-nums'], color: up ? c.primary : c.foreground }}>{clock(shown)}</T>
        <T muted>{timer.state === 'paused' ? 'Paused' : timer.mode === 'countdown' ? `of ${clock(timer.durationMs)}` : 'Stopwatch'} · {timer.date}</T>
      </View>
      <View style={{ gap: 10 }}>
        {timer.mode === 'countdown' ? alerts() : null}
        {up ? <Button label="Finish and review" icon="check" disabled={busy} onPress={() => void run(() => changeTimer('finish'))} testID="timer-finish" /> : (
          <>
            <Button label={timer.state === 'running' ? 'Pause' : 'Resume'} icon={timer.state === 'running' ? 'pause' : 'play'} variant="soft" disabled={busy}
              onPress={() => void run(() => changeTimer(timer.state === 'running' ? 'pause' : 'resume'))} testID="timer-toggle" />
            <Button label="Finish" icon="check" disabled={busy} onPress={() => void run(() => changeTimer('finish'))} testID="timer-finish" />
          </>
        )}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button label="Close" variant="ghost" style={{ flex: 1 }} onPress={close} />
          <Button label="Discard" variant="danger" style={{ flex: 1 }} disabled={busy} onPress={discard} />
        </View>
      </View>
    </View>
  );
}
