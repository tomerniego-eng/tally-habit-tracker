import React, { useEffect, useState } from 'react';
import { Linking, Modal, Platform, Switch, TextInput, View } from 'react-native';
import { authenticate, lockAvailability } from '@/lib/appLock';
import { Onboarding } from '@/components/phase5/Onboarding';
import { NavRow } from '@/components/phase5/Rows';
import { Alert } from '@/lib/alerts';
import { useNotifications } from '@/contexts/NotificationContext';

const ACCENTS = ['#2E6B65', '#B5543A', '#4F6D9A', '#8A5A83', '#B08A2E', '#5E7F3D'];
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useHabits } from '@/contexts/HabitContext';
import { Settings } from '@/lib/types';
import { normalizeQuitCounterFormat } from '@/lib/quitPresentation';
import { useColors } from '@/hooks/useColors';
import { Button, Card, Chip, DAY_NAMES, T, Tap, errMsg, haptic, useTop } from '@/components/ui';
import { DateTimeField } from '@/components/quit/DateTimeField';
import { useQuit } from '@/hooks/useQuit';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';

function Sec({ title, children }: { title: string; children: React.ReactNode }) {
  return <View style={{ marginTop: 26 }}><T v="label" muted style={{ marginBottom: 10, marginLeft: 4 }}>{title}</T><Card style={{ gap: 14 }}>{children}</Card></View>;
}

export default function SettingsScreen() {
  const c = useColors();
  const top = useTop();
  const { settings, habits, updateSettings, loadSampleData, clearSampleData } = useHabits();
  const fail = (e: unknown) => Alert.alert('Could not save', errMsg(e));
  const set = (p: Partial<Settings>) => updateSettings(p).catch(fail);
  const { supported, status, enableNotifications, reschedule } = useNotifications();
  const [accent, setAccent] = useState<string | null>(null);
  const [currency, setCurrency] = useState<string | null>(null);
  const accentText = accent ?? settings.accentColor;
  const quit = useQuit();
  const [showOnb, setShowOnb] = useState(false);
  const [lockInfo, setLockInfo] = useState<{ available: boolean; label: string; detail: string } | null>(null);
  useEffect(() => { lockAvailability().then(setLockInfo).catch(() => setLockInfo({ available: false, label: 'Device lock', detail: 'Could not check this device.' })); }, []);
  async function toggleLock(v: boolean) {
    try {
      if (v && !lockInfo?.available) { Alert.alert('Not available', lockInfo?.detail ?? 'Device authentication is not available.'); return; }
      const r = await authenticate();
      if (!r.success) { Alert.alert(v ? 'Lock not enabled' : 'Lock not disabled', r.error ?? 'Authentication did not complete.'); return; }
      await updateSettings({ appLockEnabled: v });
    } catch (e) { fail(e); }
  }
  const locales = [['system', 'System'], ['en-AU', '1,234.5 (AU)'], ['en-US', '1,234.5 (US)'], ['de-DE', '1.234,5 (DE)'], ['fr-FR', '1 234,5 (FR)']] as const;
  const checkIn = settings.quitCheckInTime ?? 1200;
  const quitArchived = quit.trackers.filter(t => t.archived).length;
  const archived = habits.filter(h => h.archived).length;
  const hasSample = habits.some(h => h.sample);
  return (
    <KeyboardAwareScrollViewCompat bottomOffset={30} style={{ flex: 1, backgroundColor: c.background }} contentContainerStyle={{ paddingTop: top + 16, paddingHorizontal: 20, paddingBottom: 130 }}>
      <T v="title">Settings</T>
      <Sec title="Your day">
        <T v="h3">Day ends at</T>
        <DateTimeField mode="time" value={`${String(Math.floor(settings.dayEndsAt / 60)).padStart(2, '0')}:${String(settings.dayEndsAt % 60).padStart(2, '0')}`}
          onChange={v => { const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(v); if (m) void set({ dayEndsAt: Number(m[1]) * 60 + Number(m[2]) }); }}
          testID="settings-day-ends-time" accessibilityLabel="Day ends at" />
        <T v="small" muted>Until then, logging still counts toward the previous day.</T>
        <T v="h3" style={{ marginTop: 6 }}>Week starts on</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {[1, 2, 3, 4, 5, 6, 0].map(d => <Chip key={d} label={DAY_NAMES[d].slice(0, 3)} selected={settings.weekStartsOn === d} onPress={() => set({ weekStartsOn: d })} />)}
        </View>
      </Sec>
      <Sec title="Today">
        <T v="h3">Completed habits</T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip label="Move to bottom" selected={settings.completedBehavior === 'bottom'} onPress={() => set({ completedBehavior: 'bottom' })} />
          <Chip label="Collapse" selected={settings.completedBehavior === 'collapse'} onPress={() => set({ completedBehavior: 'collapse' })} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}><T v="h3">Haptics</T><T v="small" muted>A soft tap on every log and a nudge on completion.</T></View>
          <Switch accessibilityLabel="Haptics" value={settings.haptics} onValueChange={v => { set({ haptics: v }); haptic(v, 'success'); }} trackColor={{ true: c.primary, false: c.muted }} />
        </View>
      </Sec>
      <Sec title="Appearance">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(['system', 'light', 'dark'] as const).map(a => <Chip key={a} label={a[0].toUpperCase() + a.slice(1)} selected={settings.appearance === a} onPress={() => set({ appearance: a })} />)}
        </View>
        <T v="h3">Accent colour</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {ACCENTS.map(a => <Tap key={a} onPress={() => { setAccent(null); void set({ accentColor: a }); }} accessibilityLabel={`Accent ${a}`}
            style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: a, borderWidth: settings.accentColor.toLowerCase() === a.toLowerCase() ? 3 : 0, borderColor: c.foreground }} />)}
        </View>
        <TextInput value={accentText} onChangeText={setAccent} autoCapitalize="none" autoCorrect={false} placeholder="#2E6B65" accessibilityLabel="Accent colour hex" placeholderTextColor={c.mutedForeground}
          style={{ height: 44, borderRadius: 12, paddingHorizontal: 14, backgroundColor: c.secondary, color: c.foreground, fontSize: 16 }} />
        {accent !== null ? <Button label="Use this colour" onPress={() => {
          if (!/^#[0-9a-f]{6}$/i.test(accentText.trim())) { Alert.alert('Invalid colour', 'Use a hex colour such as #2E6B65.'); return; }
          updateSettings({ accentColor: accentText.trim() }).then(() => setAccent(null)).catch(fail);
        }} /> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}><T v="h3">Sounds</T><T v="small" muted>A soft sound when you log.</T></View>
          <Switch accessibilityLabel="Sounds" value={settings.sounds} onValueChange={v => set({ sounds: v })} trackColor={{ true: c.primary, false: c.muted }} />
        </View>
      </Sec>
      <Sec title="Notifications">
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}><T v="h3">Reminders</T><T v="small" muted>{supported ? 'Local reminders on this device. Nothing leaves your phone.' : 'Not available in a browser preview. Reminders can be saved but none will fire here.'}</T></View>
          <Switch accessibilityLabel="Reminders" value={settings.notifications} disabled={!supported && !settings.notifications} trackColor={{ true: c.primary, false: c.muted }}
            onValueChange={v => {
              if (v) enableNotifications().then(ok => { if (!ok) Alert.alert('Permission needed', supported ? 'Allow notifications for Tally in Phone Settings.' : 'Notifications are unavailable here.'); }).catch(fail);
              else void set({ notifications: false });
            }} />
        </View>
        {supported ? <T v="small" muted>Permission: {status.permission}. Pending notifications: {status.scheduled} of 64 (rolling reminders, refreshed whenever you open Tally).</T> : null}
        {status.error ? <T v="small" color={c.destructive}>{status.error}</T> : null}
        {supported && status.permission === 'denied' && Platform.OS !== 'web' ? <Button label="Open Phone Settings" icon="settings" variant="soft" onPress={() => void Linking.openSettings()} /> : null}
        {supported && settings.notifications ? <Button label="Refresh schedule" icon="refresh-cw" variant="ghost" onPress={() => void reschedule()} /> : null}
        <T v="small" muted>Add reminders from a habit's More menu.</T>
      </Sec>
      <Sec title="Habits">
        <Tap onPress={() => router.push('/archived' as never)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Feather name="archive" size={19} color={c.foreground} />
          <T v="h3" style={{ flex: 1 }}>Archived habits</T>
          <T v="small" muted>{archived}</T>
          <Feather name="chevron-right" size={18} color={c.mutedForeground} />
        </Tap>
        <T v="small" muted>Your entries and tracking history stay on this device{Platform.OS === 'web' ? '. Browser preview storage is separate from the data on your iPhone' : ''}. AI writing prompts use only a habit name and kind, or a general journal topic.</T>
      </Sec>
      <Sec title="Friends">
        <NavRow icon="users" title="Friends" detail="Optional account. Share only what you choose, per friend" onPress={() => router.push('/friends' as never)} testID="settings-friends" />
      </Sec>
      <Sec title="Data and pauses">
        <NavRow icon="pause-circle" title="Pause habits" detail="Calendar-date pauses for all or selected habits" onPress={() => router.push('/vacation' as never)} testID="settings-vacation" />
        <NavRow icon="shield" title="Data safety" detail="Export, import, merge or replace" onPress={() => router.push('/data-safety' as never)} testID="settings-data-safety" />
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}><T v="h3">Monthly export reminder</T><T v="small" muted>{settings.lastBackupAt ? `Last export: ${new Date(settings.lastBackupAt).toLocaleDateString()}` : 'No export yet.'}</T></View>
          <Switch value={!!settings.backupReminder} onValueChange={v => {
            if (v && !settings.notifications && supported) void enableNotifications().then(ok => {
              if (ok) return set({ backupReminder: true });
              Alert.alert('Permission needed', 'Allow notifications in Phone Settings to receive a monthly export reminder.');
            }).catch(fail);
            else void set({ backupReminder: v });
          }} trackColor={{ true: c.primary, false: c.muted }} accessibilityLabel="Monthly export reminder" />
        </View>
        <T v="small" muted>On the first of each month at 10:00. This only reminds you to export; it does not save a backup automatically.</T>
      </Sec>
      <Sec title="Format and language">
        <T v="h3">Language</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><Chip label="English" selected onPress={() => set({ language: 'en' })} /></View>
        <T v="h3">Number format</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {locales.map(([k, l]) => <Chip key={k} label={l} selected={(settings.numberLocale ?? 'system') === k} onPress={() => set({ numberLocale: k })} />)}
        </View>
      </Sec>
      <Sec title="Privacy">
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}><T v="h3">{lockInfo?.label ?? 'App lock'}</T><T v="small" muted>{lockInfo ? lockInfo.detail : 'Checking this device.'} Uses your device passcode or biometrics; Tally stores no password.</T></View>
          <Switch value={!!settings.appLockEnabled} disabled={!lockInfo || (!lockInfo.available && !settings.appLockEnabled)} onValueChange={v => void toggleLock(v)} trackColor={{ true: c.primary, false: c.muted }} accessibilityLabel="App lock" />
        </View>
        <Button label="Replay introduction" icon="play-circle" variant="soft" onPress={() => setShowOnb(true)} testID="settings-replay-onboarding" />
      </Sec>
      <Modal visible={showOnb} animationType="slide" onRequestClose={() => setShowOnb(false)}><Onboarding onDone={() => setShowOnb(false)} /></Modal>
      <Sec title="Quit">
        <T v="h3">Currency</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {['AUD', 'USD', 'EUR', 'GBP', 'NZD', 'CAD'].map(k => <Chip key={k} label={k} selected={settings.currency === k} onPress={() => { setCurrency(null); void set({ currency: k }); }} />)}
        </View>
        <TextInput value={currency ?? settings.currency} onChangeText={v => setCurrency(v.toUpperCase())} autoCapitalize="characters" maxLength={3} accessibilityLabel="Currency code" testID="settings-currency" style={{ height: 44, borderRadius: 12, paddingHorizontal: 14, backgroundColor: c.secondary, color: c.foreground, fontSize: 16 }} />
        {currency !== null ? <Button label="Save currency" onPress={() => { updateSettings({ currency: currency.trim() }).then(() => setCurrency(null)).catch(fail); }} /> : null}
        <T v="small" muted>Changing currency only changes the label. Amounts are not converted.</T>
        <T v="h3">Default counter format</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {([['hours', 'Total hours'], ['days', 'Days + time'], ['weeks', 'Weeks + days']] as const).map(([k, l]) => <Chip key={k} label={l} selected={normalizeQuitCounterFormat(settings.quitDefaultFormat) === k} onPress={() => set({ quitDefaultFormat: k })} />)}
        </View>
        <T v="h3">Daily check-in time</T>
        <DateTimeField mode="time" value={`${String(Math.floor(checkIn / 60)).padStart(2, '0')}:${String(checkIn % 60).padStart(2, '0')}`} onChange={v => { const m = /^(\d{1,2}):(\d{2})$/.exec(v); if (m && Number(m[1]) < 24 && Number(m[2]) < 60) void set({ quitCheckInTime: Number(m[1]) * 60 + Number(m[2]) }); }} testID="settings-checkin-time" />
        <T v="small" muted>Default time after which you can confirm today’s quit check-ins. Each tracker can override this time and use its own schedule. Default 20:00.</T>
        <Tap onPress={() => router.push('/quit/archived' as never)} testID="settings-quit-archived" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Feather name="archive" size={19} color={c.foreground} />
          <T v="h3" style={{ flex: 1 }}>Archived quit trackers</T>
          <T v="small" muted>{quitArchived}</T>
          <Feather name="chevron-right" size={18} color={c.mutedForeground} />
        </Tap>
      </Sec>
      <Sec title="Developer">
        <T v="small" muted>Optional sample habits with 100 days of history. Loading again replaces sample habits and their entries, including any changes you made to them. Your own habits stay.</T>
        <Button label="Load sample data" icon="download" variant="soft" onPress={() => loadSampleData().catch(fail)} testID="load-sample" />
        <Button label="Clear sample data" icon="trash" variant="danger" disabled={!hasSample}
          onPress={() => Alert.alert('Clear sample data?', 'Only the sample habits and their logs are removed. Your own habits stay.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Clear', style: 'destructive', onPress: () => clearSampleData().catch(fail) }])} />
      </Sec>
    </KeyboardAwareScrollViewCompat>
  );
}
