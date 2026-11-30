import React, { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Image, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Alert } from '@/lib/alerts';
import { HABIT_COLORS } from '@/constants/colors';
import { useColors } from '@/hooks/useColors';
import { useQuit } from '@/hooks/useQuit';
import { Button, Card, Chip, DAY_NAMES, ScreenHeader, T, Tap, errMsg, haptic, prettyDate, useBottom } from '@/components/ui';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { DateTimeField } from '@/components/quit/DateTimeField';
import { pickSupportContact } from '@/lib/supportContacts';
import { AlcoholWarning, Field, ToggleRow } from '@/components/quit/parts';
import { parseQuitDate, quitDateFields } from '@/lib/quit';
import { addDays } from '@/lib/calculations';
import { saveReasonPhoto } from '@/lib/quitPhotos';
import { CustomMilestone, QuitTracker, QuitTrackerInput, QuitType } from '@/lib/quitTypes';
import { nextQuitCheckInDate } from '@/lib/quitSchedule';

export default function EditQuit() {
  const q = useQuit(); const c = useColors();
  if (!q.ready) return <View style={{ flex: 1, backgroundColor: c.background }}><ScreenHeader left="close" /></View>;
  return <Form />;
}

function Form() {
  const c = useColors(); const bottom = useBottom(); const q = useQuit();
  const { id, preset } = useLocalSearchParams<{ id?: string; preset?: string }>();
  const ex = id ? q.trackers.find(t => t.id === id) : undefined;
  const p0 = q.presets.find(p => p.type === preset);
  const f0 = quitDateFields(ex?.quitAt ?? Date.now());
  const [type, setType] = useState<QuitType>(ex?.type ?? p0?.type ?? 'custom');
  const [name, setName] = useState(ex?.name ?? p0?.name ?? '');
  const [icon, setIcon] = useState(ex?.icon ?? p0?.icon ?? '🌱');
  const [color, setColor] = useState(ex?.color ?? p0?.color ?? HABIT_COLORS[4]);
  const [date, setDate] = useState(f0.date); const [time, setTime] = useState(f0.time);
  const [spend, setSpend] = useState(ex?.spend ? String(ex.spend) : '');
  const [period, setPeriod] = useState<'day' | 'week'>(ex?.spendPeriod ?? 'day');
  const [mins, setMins] = useState(ex?.minutesPerDay ? String(ex.minutesPerDay) : '');
  const [reasons, setReasons] = useState(ex?.reasons ?? '');
  const [photos, setPhotos] = useState<string[]>(ex?.photos ?? []);
  const [contacts, setContacts] = useState(ex?.contacts ?? []);
  const [ms, setMs] = useState<CustomMilestone[]>(ex?.customMilestones ?? []);
  const [mLabel, setMLabel] = useState(''); const [mDate, setMDate] = useState(addDays(quitDateFields(Date.now()).date, 1));
  const [useMoney, setUseMoney] = useState((ex?.spend ?? 0) > 0); const [useTime, setUseTime] = useState((ex?.minutesPerDay ?? 0) > 0);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const globalMinute = q.settings.quitCheckInTime ?? 1200;
  const toClock = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
  const [checkTime, setCheckTime] = useState(toClock(ex?.checkInTime ?? globalMinute));
  const [defaultTime, setDefaultTime] = useState(ex?.checkInTime == null);
  const [frequency, setFrequency] = useState<QuitTracker['checkInFrequency']>(ex?.checkInFrequency ?? 'daily');
  const [every, setEvery] = useState(String(ex?.checkInEvery ?? 2));
  const [checkDays, setCheckDays] = useState(ex?.checkInDays ?? [0, 1, 2, 3, 4, 5, 6]);
  const [checkReminder, setCheckReminder] = useState(ex?.checkInReminder ?? false);
  const num = (s: string) => (s.trim() ? Number(s.replace(',', '.')) : 0);
  const scheduleFields = () => ({
    checkInTime: defaultTime ? null : Number(checkTime.split(':')[0]) * 60 + Number(checkTime.split(':')[1]),
    checkInFrequency: frequency, checkInEvery: frequency === 'interval' ? num(every) : undefined,
    checkInDays: frequency === 'weekdays' ? checkDays : undefined, checkInReminder: checkReminder,
  });
  const nextDate = (() => {
    try {
      return nextQuitCheckInDate({ ...ex, ...scheduleFields(), quitAt: parseQuitDate(date, time) } as QuitTracker, q.today, q.settings);
    } catch { return null; }
  })();

  const pick = (t: QuitType) => {
    setType(t); const pr = q.presets.find(x => x.type === t);
    if (pr && !ex) { setName(pr.name); setIcon(pr.icon); setColor(pr.color); }
  };
  async function addPhoto() {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (r.canceled || !r.assets[0]) return;
      const saved = await saveReasonPhoto(r.assets[0].uri);
      setPhotos(x => [...x, saved]);
    } catch (e) { Alert.alert('Could not add photo', errMsg(e)); }
  }
  function addMilestone() {
    if (!mLabel.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(mDate)) { Alert.alert('Custom milestone', 'Give it a name and pick a date.'); return; }
    try {
      if (parseQuitDate(mDate, '00:00') <= parseQuitDate(date, time)) { Alert.alert('Custom milestone', 'Choose a date after the quit date and time.'); return; }
    } catch (e) { Alert.alert('Custom milestone', errMsg(e)); return; }
    const m: CustomMilestone = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, label: mLabel.trim(), amount: 1, unit: 'days', targetDate: mDate };
    setMs([...ms, m]); setMLabel('');
  }
  async function pickContact() {
    try {
      const r = await pickSupportContact(); if (!r) return;
      const doAdd = (number: string) => setContacts(x => x.length >= 3 ? x : [...x, { name: r.name, phone: number }]);
      if (r.phones.length === 0) { doAdd(''); return; }
      if (r.phones.length === 1) { doAdd(r.phones[0].number); return; }
      Alert.alert(`Which number for ${r.name}?`, undefined, [...r.phones.map(p => ({ text: `${p.label}: ${p.number}`, onPress: () => doAdd(p.number) })), { text: 'Cancel', style: 'cancel' as const }]);
    } catch (e) { Alert.alert('Could not choose contact', errMsg(e)); }
  }
  async function save() {
    if (!name.trim()) { setErr('Give this tracker a name.'); return; }
    let at: number;
    try { at = parseQuitDate(date.trim(), time.trim()); } catch (e) { setErr(errMsg(e)); return; }
    if (!Number.isFinite(at)) { setErr('That date and time is not valid.'); return; }
    if (at > Date.now()) { setErr('The quit date cannot be in the future.'); return; }
    const sp = useMoney ? num(spend) : 0; const mp = useTime ? num(mins) : 0;
    if (!(sp >= 0) || !(mp >= 0)) { setErr('Spend and time must be numbers, 0 or more.'); return; }
    const input: QuitTrackerInput = {
      name: name.trim(), icon: icon.trim() || '🌱', color, type, quitAt: at, format: ex?.format ?? null,
      spend: sp, spendPeriod: period, minutesPerDay: mp, reasons: reasons.trim(), photos,
      contacts: contacts.filter(x => x.name.trim() || x.phone.trim()).slice(0, 3),
      pledgeEnabled: false, reviewEnabled: false, pledgeReminder: null, reviewReminder: null, customMilestones: ms,
      ...scheduleFields(),
    };
    try { setErr(''); setBusy(true); await q.saveTracker(input, ex?.id); haptic(q.settings.haptics, 'success'); if (router.canGoBack()) router.back(); else router.replace('/quit'); }
    catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  }
  const sec = (title: string, sub?: string) => <View style={{ marginTop: 22, marginBottom: 10, marginLeft: 4 }}><T v="label" muted>{title}</T>{sub ? <T v="small" muted>{sub}</T> : null}</View>;
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title={ex ? 'Edit tracker' : 'New tracker'} left="close" />
      <KeyboardAwareScrollViewCompat contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: bottom + 40 }} bottomOffset={30}>
        <AlcoholWarning type={type} />
        {sec('What you are quitting')}
        <Card style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {q.presets.filter(p => p.type !== 'custom').map(p => <Chip key={p.type} label={`${p.icon} ${p.name}`} selected={type === p.type} color={p.color} onPress={() => pick(p.type)} />)}
            <Chip label="Custom" selected={type === 'custom'} onPress={() => pick('custom')} />
          </View>
          <View><T v="small" muted style={{ marginBottom: 6 }}>Tracker title</T><Field value={name} onChangeText={setName} placeholder="e.g. Evening wine" testID="quit-name" /></View>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: color + '30', borderWidth: 3, borderColor: color, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 26 }}>{icon}</Text></View>
            <View style={{ flex: 1 }}><T v="small" muted style={{ marginBottom: 6 }}>Icon (emoji)</T><Field value={icon} onChangeText={setIcon} testID="quit-icon" /></View>
          </View>
          <T v="small" muted>Colour</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {HABIT_COLORS.map(k => <Tap key={k} onPress={() => setColor(k)} accessibilityLabel={`Colour ${k}`} testID={`quit-color-${k}`} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: k, borderWidth: color === k ? 4 : 0, borderColor: c.background }} />)}
          </View>
        </Card>
        {sec('Quit date and time', 'Tally counts elapsed time from here.')}
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><T v="small" muted style={{ marginBottom: 6 }}>Date</T><DateTimeField mode="date" value={date} onChange={setDate} maximumDate={quitDateFields(Date.now()).date} testID="quit-date" /></View>
            <View style={{ width: 144 }}><T v="small" muted style={{ marginBottom: 6 }}>Time</T><DateTimeField mode="time" value={time} onChange={setTime} testID="quit-time" /></View>
          </View>
          <View style={{ flexDirection: 'row' }}><Chip label="Use now" icon="clock" onPress={() => { const f = quitDateFields(Date.now()); setDate(f.date); setTime(f.time); }} /></View>
          <T v="small" muted>Any past date works, including decades ago. It cannot be in the future.</T>
        </Card>
        {sec('Check-in schedule', 'Choose when “Yes, I refrained” becomes available for this tracker.')}
        <Card style={{ gap: 12 }}>
          <T v="small" muted>Available from</T>
          <DateTimeField mode="time" value={defaultTime ? toClock(globalMinute) : checkTime}
            onChange={value => { setCheckTime(value); setDefaultTime(false); }} testID="quit-checkin-time" />
          <View style={{ flexDirection: 'row' }}><Chip label={`Use Settings time · ${toClock(globalMinute)}`} selected={defaultTime}
            onPress={() => setDefaultTime(true)} /></View>
          <T v="small" muted>How often to check in</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Chip label="Every day" selected={frequency === 'daily'} onPress={() => setFrequency('daily')} testID="quit-frequency-daily" />
            <Chip label="Every N days" selected={frequency === 'interval'} onPress={() => setFrequency('interval')} testID="quit-frequency-interval" />
            <Chip label="Choose weekdays" selected={frequency === 'weekdays'} onPress={() => setFrequency('weekdays')} testID="quit-frequency-weekdays" />
          </View>
          {frequency === 'interval' ? <>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><T v="body">Every</T>
              <Field value={every} onChangeText={setEvery} keyboardType="number-pad" testID="quit-checkin-every" style={{ width: 86, textAlign: 'center' }} /><T v="body">days</T></View>
            <T v="small" muted>Starts on your quit date, then repeats every {every || 'N'} days. A restarted attempt begins a new schedule.</T>
          </> : null}
          {frequency === 'weekdays' ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {Array.from({ length: 7 }, (_, i) => (q.settings.weekStartsOn + i) % 7).map(d =>
              <Chip key={d} label={DAY_NAMES[d].slice(0, 3)} selected={checkDays.includes(d)} testID={`quit-checkin-day-${d}`}
                onPress={() => setCheckDays(before => before.includes(d) ? before.filter(x => x !== d) : [...before, d].sort())} />)}
          </View> : null}
          {nextDate ? <T v="small" muted>Next scheduled day: {prettyDate(nextDate)}. Earlier scheduled days can still be confirmed from Today’s calendar.</T> : null}
          <T v="small" muted>Off-days are not counted as missed. This schedule never changes your running quit counter.</T>
          <ToggleRow title="Check-in reminder" sub={q.settings.notifications ? 'A local reminder at the selected time, on scheduled days only.' : 'Enable notifications in Settings to receive reminders.'}
            value={checkReminder} onChange={setCheckReminder} testID="quit-checkin-reminder" />
        </Card>
        {sec('Savings', 'Both optional.')}
        <Card style={{ gap: 12 }}>
          <ToggleRow title="Track money saved" sub="What it used to cost" value={useMoney} onChange={setUseMoney} testID="quit-money-toggle" />
          {useMoney ? <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            <Field value={spend} onChangeText={setSpend} keyboardType="decimal-pad" placeholder={`Spent (${q.settings.currency ?? 'AUD'})`} style={{ flex: 1 }} testID="quit-spend" />
            <Chip label="per day" selected={period === 'day'} onPress={() => setPeriod('day')} />
            <Chip label="per week" selected={period === 'week'} onPress={() => setPeriod('week')} />
          </View> : null}
          <ToggleRow title="Track time saved" sub="Minutes it took per day" value={useTime} onChange={setUseTime} testID="quit-time-toggle" />
          {useTime ? <Field value={mins} onChangeText={setMins} keyboardType="decimal-pad" placeholder="Minutes it took per day" testID="quit-minutes" /> : null}
        </Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 22, marginBottom: 10, marginLeft: 4 }}><Ionicons name="leaf" size={18} color={c.success} /><T v="label" muted>My reasons</T></View>
        <Card style={{ gap: 10 }}>
          <Field value={reasons} onChangeText={setReasons} multiline placeholder="Why I'm doing this" testID="quit-reasons" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {photos.map(u => (
              <Tap key={u} onPress={() => setPhotos(photos.filter(x => x !== u))} accessibilityLabel="Remove photo">
                <Image source={{ uri: u }} style={{ width: 84, height: 84, borderRadius: 14, backgroundColor: c.muted }} />
                <View style={{ position: 'absolute', top: 4, right: 4, backgroundColor: c.background, borderRadius: 10, paddingHorizontal: 6 }}><T v="small">×</T></View>
              </Tap>
            ))}
            <Tap onPress={() => void addPhoto()} accessibilityLabel="Add photo" testID="quit-add-photo" style={{ width: 84, height: 84, borderRadius: 14, backgroundColor: c.secondary, alignItems: 'center', justifyContent: 'center' }}><T v="h2" muted>+</T></Tap>
          </View>
        </Card>
        {sec('Support contacts', 'Up to 3. Shown as call and message buttons in urge support. Stored only on this device.')}
        <Card style={{ gap: 10 }}>
          {contacts.map((x, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <Field value={x.name} placeholder="Name" style={{ flex: 1 }} onChangeText={v => setContacts(contacts.map((y, j) => j === i ? { ...y, name: v } : y))} testID={`contact-name-${i}`} />
              <Field value={x.phone} placeholder="Phone" keyboardType="phone-pad" style={{ flex: 1 }} onChangeText={v => setContacts(contacts.map((y, j) => j === i ? { ...y, phone: v } : y))} testID={`contact-phone-${i}`} />
              <Chip label="×" onPress={() => setContacts(contacts.filter((_, j) => j !== i))} />
            </View>
          ))}
          {contacts.length < 3 ? <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}><Chip label="Choose from phone" icon="user-plus" onPress={() => void pickContact()} /><Chip label="Enter manually" icon="edit-2" onPress={() => setContacts([...contacts, { name: '', phone: '' }])} /></View> : null}
        </Card>
        {sec('Custom milestones', 'Built-in milestones are automatic. Add personal dates to the same timeline below.')}
        <Card style={{ gap: 10 }}>
          {ms.map(m => <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center' }}><T v="body" style={{ flex: 1 }}>{m.label} · {(m as CustomMilestone & { targetDate?: string }).targetDate ?? `${m.amount} ${m.unit}`}</T><Chip label="Remove" onPress={() => setMs(ms.filter(x => x.id !== m.id))} /></View>)}
          <Field value={mLabel} onChangeText={setMLabel} placeholder="Name, e.g. Wedding day" testID="ms-label" />
          <DateTimeField mode="date" value={mDate} onChange={setMDate} testID="ms-date" />
          <View style={{ flexDirection: 'row' }}><Chip label="Add milestone" icon="plus" onPress={addMilestone} /></View>
        </Card>
        {err ? <T v="small" color={c.destructive} style={{ marginTop: 16 }}>{err}</T> : null}
        <Button label={busy ? 'Saving…' : ex ? 'Save changes' : 'Start tracking'} icon="check" tint={color} onPress={() => void save()} disabled={busy} style={{ marginTop: 22 }} testID="quit-save" />
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}
