import React, { useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Alert } from '@/lib/alerts';
import { useHabits } from '@/contexts/HabitContext';
import { useColors } from '@/hooks/useColors';
import { Button, Card, Chip, ScreenHeader, T, errMsg, useBottom } from '@/components/ui';
import { Notice } from '@/components/phase5/Rows';
import { BackupEnvelope, backupSummary } from '@/lib/backup';
import { exportBackup, pickBackup } from '@/lib/backupFiles';

export default function DataSafetyScreen() {
  const c = useColors();
  const bottom = useBottom();
  const { settings, updateSettings, getSnapshot, restoreBackup } = useHabits();
  const [busy, setBusy] = useState<null | 'json' | 'csv' | 'pick' | 'restore'>(null);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'error' | 'info'; text: string } | null>(null);
  const [backup, setBackup] = useState<BackupEnvelope | null>(null);
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const lock = useRef(false);
  const last = settings.lastBackupAt;

  async function doExport(format: 'json' | 'csv') {
    if (lock.current) return;
    lock.current = true; setBusy(format); setMsg(null);
    try {
      const data = await getSnapshot();
      await exportBackup(data, format);
      if (format === 'json') {
        await updateSettings({ lastBackupAt: Date.now() });
        setMsg({ tone: 'ok', text: 'JSON export finished. Closing the share sheet without saving may still count here, so check that the file is where you expect it.' });
      } else setMsg({ tone: 'ok', text: 'CSV logs export finished.' });
    } catch (e) { setMsg({ tone: 'error', text: `Export failed: ${errMsg(e)}` }); }
    finally { lock.current = false; setBusy(null); }
  }
  async function choose() {
    if (lock.current) return;
    lock.current = true; setBusy('pick'); setMsg(null);
    try {
      const b = await pickBackup();
      if (b) { setBackup(b); setMode('merge'); } else setMsg({ tone: 'info', text: 'No file selected.' });
    } catch (e) { setBackup(null); setMsg({ tone: 'error', text: `This file cannot be used: ${errMsg(e)}` }); }
    finally { lock.current = false; setBusy(null); }
  }
  async function run() {
    if (!backup || lock.current) return;
    lock.current = true; setBusy('restore'); setMsg(null);
    try {
      await restoreBackup(backup, mode);
      setBackup(null);
      setMsg({ tone: 'ok', text: mode === 'merge' ? 'Merge finished. New items were added; existing ones were left unchanged.' : 'Replace finished. Tracking data now matches the file.' });
    } catch (e) { setMsg({ tone: 'error', text: `Import failed and nothing was reported as changed: ${errMsg(e)}` }); }
    finally { lock.current = false; setBusy(null); }
  }
  function confirmRestore() {
    if (mode === 'merge') { void run(); return; }
    Alert.alert('Replace all tracking data?', 'Your current habits, logs, quit trackers, mood entries and settings on this device will be replaced by the file. This cannot be undone. Export first if you need a copy.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Replace', style: 'destructive', onPress: () => void run() },
    ]);
  }
  const s = backup ? backupSummary(backup.data) : null;
  const counts: [string, number][] = s ? [['Habits', s.habits], ['Logs', s.logs], ['Quit trackers', s.quitTrackers], ['Mood entries', s.moodEntries], ['Photos', s.photos]] : [];
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title="Data safety" />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: bottom + 60, gap: 16 }}>
        <Notice>Everything stays on this device. Exported JSON files hold all your data, including photos, and are not encrypted. Keep them somewhere private.</Notice>
        {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}
        <Card style={{ gap: 12 }}>
          <T v="label" muted>Export</T>
          <T v="small" muted>{last ? `Last export: ${new Date(last).toLocaleString()}. This is the last time an export completed, not a verified backup.` : 'No export yet.'}</T>
          <Button label={busy === 'json' ? 'Preparing' : 'Export complete data (JSON)'} icon="download" onPress={() => void doExport('json')} disabled={!!busy} testID="export-json" />
          <Button label={busy === 'csv' ? 'Preparing' : 'Export logs (CSV)'} icon="file-text" variant="soft" onPress={() => void doExport('csv')} disabled={!!busy} testID="export-csv" />
          <T v="small" muted>CSV contains logs only and cannot be imported back.</T>
        </Card>
        <Card style={{ gap: 12 }}>
          <T v="label" muted>Import</T>
          <Button label={busy === 'pick' ? 'Reading file' : 'Choose JSON backup'} icon="upload" variant="soft" onPress={() => void choose()} disabled={!!busy} testID="pick-backup" />
          {s && backup ? <>
            <T v="h3">File contents</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {counts.map(([k, n]) => <View key={k} style={{ backgroundColor: c.secondary, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 }}><T v="small">{n} {k.toLowerCase()}</T></View>)}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Chip label="Merge" selected={mode === 'merge'} onPress={() => setMode('merge')} disabled={!!busy} />
              <Chip label="Replace" selected={mode === 'replace'} onPress={() => setMode('replace')} color={c.destructive} disabled={!!busy} />
            </View>
            <T v="small" muted>{mode === 'merge'
              ? 'Merge adds habits (with logs and reminders), quit trackers (with history) and mood entries that are not already here. Existing habits, quit trackers and their history, and your settings stay as they are.'
              : 'Replace swaps your tracking data and settings for the file. This device lock and onboarding status are kept, and an imported running timer is paused.'}</T>
            <Button label={busy === 'restore' ? 'Importing' : mode === 'merge' ? 'Merge into this device' : 'Replace data on this device'} icon={mode === 'merge' ? 'git-merge' : 'refresh-cw'} variant={mode === 'replace' ? 'danger' : 'primary'} onPress={confirmRestore} disabled={!!busy} testID="restore-go" />
            <Button label="Cancel import" variant="ghost" onPress={() => { setBackup(null); setMsg(null); }} disabled={busy === 'restore'} />
          </> : <T v="small" muted>The file is checked before anything is changed.</T>}
        </Card>
      </ScrollView>
    </View>
  );
}
