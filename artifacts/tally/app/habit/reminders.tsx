import React, { useState } from 'react';
import { Linking, Platform, Switch, TextInput, View } from 'react-native';
import { Alert } from '@/lib/alerts';
import { router, useLocalSearchParams } from 'expo-router';
import { useHabits } from '@/contexts/HabitContext';
import { useNotifications } from '@/contexts/NotificationContext';
import { Reminder, ReminderInput } from '@/lib/types';
import { useColors } from '@/hooks/useColors';
import { Button, Card, Chip, DAY_NAMES, ScreenHeader, T, Tap, errMsg, haptic } from '@/components/ui';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { DateTimeField } from '@/components/quit/DateTimeField';

const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
function parse(s: string): number | null {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(s.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}
const ORDER = [1, 2, 3, 4, 5, 6, 0];
const describe = (r: Reminder) => {
  const d = r.days.length === 7 ? 'Every day' : ORDER.filter(x => r.days.includes(x)).map(x => DAY_NAMES[x].slice(0, 3)).join(', ');
  return `${r.kind === 'fixed' ? `At ${hhmm(r.time)}` : `Every ${r.every} min, ${hhmm(r.from)} to ${hhmm(r.to)}`} · ${d}`;
};

export default function Reminders() {
  const c = useColors();
  const p = useLocalSearchParams<{ habitId?: string }>();
  const habitId = Array.isArray(p.habitId) ? p.habitId[0] : p.habitId;
  const { habits, reminders, settings, saveReminder, deleteReminder, updateSettings } = useHabits();
  const { supported, status, enableNotifications } = useNotifications();
  const habit = habits.find(h => h.id === habitId);
  const list = reminders.filter(r => r.habitId === habitId);
  const [editing, setEditing] = useState<string | null>(null); // 'new' | id
  const [enabled, setEnabled] = useState(true);
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [kind, setKind] = useState<'fixed' | 'interval'>('fixed');
  const [time, setTime] = useState('08:00');
  const [from, setFrom] = useState('09:00');
  const [to, setTo] = useState('17:00');
  const [every, setEvery] = useState('60');
  const [busy, setBusy] = useState(false);

  const open = (r?: Reminder) => {
    setEditing(r?.id ?? 'new'); setEnabled(r?.enabled ?? true); setDays(r?.days ?? [0, 1, 2, 3, 4, 5, 6]); setKind(r?.kind ?? 'fixed');
    setTime(hhmm(r?.time ?? 480)); setFrom(hhmm(r?.from ?? 540)); setTo(hhmm(r?.to ?? 1020)); setEvery(String(r?.every ?? 60));
  };
  async function guard(fn: () => Promise<void>) {
    if (busy) return; setBusy(true);
    try { await fn(); } catch (e) { haptic(settings.haptics, 'warn'); Alert.alert('Could not save', errMsg(e)); } finally { setBusy(false); }
  }
  function save() {
    const t = parse(time), f = parse(from), o = parse(to), n = Number(every);
    if (kind === 'fixed' && t === null) return Alert.alert('Invalid time', 'Use a 24-hour time such as 07:30.');
    if (kind === 'interval' && (f === null || o === null)) return Alert.alert('Invalid time', 'Use 24-hour times such as 09:00.');
    if (kind === 'interval' && !(Number.isInteger(n) && n >= 1)) return Alert.alert('Invalid interval', 'Enter whole minutes, 1 or more.');
    if (!days.length) return Alert.alert('Choose days', 'Pick at least one weekday.');
    const input: ReminderInput = { enabled, days: [...days].sort(), kind, time: t ?? 0, from: f ?? 0, to: o ?? 0, every: Number.isInteger(n) && n >= 1 ? n : 60 };
    void guard(async () => { await saveReminder(habit!.id, input, editing === 'new' ? undefined : editing!); haptic(settings.haptics, 'success'); setEditing(null); });
  }
  const input = { height: 46, borderRadius: 12, paddingHorizontal: 14, backgroundColor: c.secondary, color: c.foreground, fontSize: 16 } as const;
  const field = (label: string, v: string, set: (s: string) => void, kb: 'numbers-and-punctuation' | 'number-pad' = 'numbers-and-punctuation') => (
    <View style={{ flex: 1, gap: 6 }}><T v="label" muted>{label}</T>
      {kb === 'number-pad'
        ? <TextInput value={v} onChangeText={set} keyboardType={kb} accessibilityLabel={label} style={input} />
        : <DateTimeField mode="time" value={v} onChange={set} accessibilityLabel={label} testID={`reminder-${label.toLowerCase().replace(/\s+/g, '-')}`} />}
    </View>
  );

  if (!habit) return <View style={{ flex: 1, backgroundColor: c.background }}><ScreenHeader title="Reminders" /><View style={{ padding: 24 }}><T muted>This habit could not be found.</T></View></View>;

  const warn = !supported ? 'Notifications are not available in a browser preview. You can still save reminders, but none will fire here. They work in the iPhone app.'
    : !settings.notifications ? 'Notifications are off, so saved reminders will not fire.'
    : status.permission === 'denied' ? 'Notification permission is denied. Your reminders are kept, but none will fire until you allow them in Phone Settings.' : null;

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title="Reminders" />
      <KeyboardAwareScrollViewCompat bottomOffset={30} contentContainerStyle={{ padding: 20, paddingBottom: 80, gap: 14 }}>
        <T v="title">{habit.icon} {habit.name}</T>
        {warn ? (
          <Card style={{ gap: 10, backgroundColor: c.accent }}>
            <T v="small" color={c.accentForeground}>{warn}</T>
            {supported && !settings.notifications ? <Button label="Turn on notifications" icon="bell" onPress={() => void guard(async () => { const ok = await enableNotifications(); if (!ok) Alert.alert('Permission needed', 'Allow notifications in Phone Settings to receive reminders.'); })} /> : null}
            {supported && status.permission === 'denied' && Platform.OS !== 'web' ? <Button label="Open Phone Settings" variant="soft" onPress={() => void Linking.openSettings()} /> : null}
            <Tap onPress={() => router.push('/settings' as never)}><T v="small" color={c.accentForeground} style={{ textDecorationLine: 'underline' }}>Notification settings</T></Tap>
          </Card>
        ) : null}
        {status.error ? <T v="small" color={c.destructive}>{status.error}</T> : null}

        {list.length === 0 && !editing ? <T muted>No reminders yet. Add as many as you like.</T> : null}
        {list.map(r => editing === r.id ? null : (
          <Card key={r.id} style={{ gap: 10, opacity: r.enabled ? 1 : 0.6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <T v="h3" style={{ flex: 1 }}>{describe(r)}</T>
              <Switch value={r.enabled} accessibilityLabel="Reminder enabled" trackColor={{ true: c.primary, false: c.muted }}
                onValueChange={v => void guard(() => saveReminder(habit.id, { enabled: v, days: r.days, kind: r.kind, time: r.time, from: r.from, to: r.to, every: r.every }, r.id))} />
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button label="Edit" icon="edit-2" variant="soft" style={{ flex: 1 }} onPress={() => open(r)} />
              <Button label="Delete" icon="trash-2" variant="danger" style={{ flex: 1 }} disabled={busy}
                onPress={() => Alert.alert('Delete reminder?', describe(r), [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => void guard(() => deleteReminder(r.id)) }])} />
            </View>
          </Card>
        ))}

        {editing ? (
          <Card style={{ gap: 14 }}>
            <T v="h2">{editing === 'new' ? 'New reminder' : 'Edit reminder'}</T>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Chip label="At a time" selected={kind === 'fixed'} onPress={() => setKind('fixed')} />
              <Chip label="Every N minutes" selected={kind === 'interval'} onPress={() => setKind('interval')} />
            </View>
            {kind === 'fixed' ? <View style={{ flexDirection: 'row' }}>{field('Time (24h)', time, setTime)}</View> : (
              <>
                <View style={{ flexDirection: 'row', gap: 10 }}>{field('From', from, setFrom)}{field('To (inclusive)', to, setTo)}</View>
                <View style={{ flexDirection: 'row' }}>{field('Every (minutes)', every, setEvery, 'number-pad')}</View>
              </>
            )}
            <T v="label" muted>Days</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {ORDER.map(d => <Chip key={d} label={DAY_NAMES[d].slice(0, 3)} selected={days.includes(d)} onPress={() => setDays(x => x.includes(d) ? x.filter(y => y !== d) : [...x, d])} />)}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <T v="h3" style={{ flex: 1 }}>Enabled</T>
              <Switch value={enabled} onValueChange={setEnabled} trackColor={{ true: c.primary, false: c.muted }} />
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button label="Cancel" variant="soft" style={{ flex: 1 }} onPress={() => setEditing(null)} />
              <Button label="Save" icon="check" style={{ flex: 1 }} disabled={busy} onPress={save} testID="reminder-save" />
            </View>
          </Card>
        ) : <Button label="Add reminder" icon="plus" onPress={() => open()} testID="reminder-add" />}
        <T v="small" muted>Reminders skip days when the habit is already complete, skipped or inactive. The next 7 days are scheduled, up to the phone's limit of 64 pending notifications.</T>
        {!settings.notifications ? null : <Button label="Turn notifications off" variant="ghost" onPress={() => void updateSettings({ notifications: false }).catch(e => Alert.alert('Could not save', errMsg(e)))} />}
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}
