import React, { useEffect, useMemo, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useHabits } from '@/contexts/HabitContext';
import { MoodEntry } from '@/lib/journalTypes';
import { saveReasonPhoto } from '@/lib/quitPhotos';
import { useColors } from '@/hooks/useColors';
import { Button, Chip, T, Tap, errMsg, haptic, prettyDate, useBottom } from '@/components/ui';
import { CalendarSheet } from '@/components/CalendarSheet';
import { MOODS, MoodKey, PRESET_TAGS, timeOf } from '@/components/journal/mood';
import { MoodFace } from '@/components/journal/MoodFace';
import { AIWritingField } from '@/components/AIWritingField';

export function MoodEditor({ visible, entry, startDate, onClose }: { visible: boolean; entry: MoodEntry | null; startDate: string; onClose: () => void }) {
  const c = useColors();
  const bottom = useBottom();
  const { today, journal, settings, saveMood, deleteMood } = useHabits();
  const entries = journal?.entries ?? [];
  const [id, setId] = useState<string | undefined>(undefined);
  const [date, setDate] = useState(startDate);
  const [mood, setMood] = useState<MoodKey | 0>(0);
  const [tags, setTags] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [custom, setCustom] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [cal, setCal] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const token = React.useRef(0);
  const locked = busy || photoBusy;
  const guardedClose = () => { if (locked) return; token.current++; setConfirmDel(false); onClose(); };
  const created = entry && entry.id === id ? entry.createdAt : null;

  const load = (e: MoodEntry | null, d: string) => {
    token.current++; setConfirmDel(false); setPhotoBusy(false);
    setId(e?.id); setDate(e?.date ?? d); setMood(e?.mood ?? 0); setTags(e?.tags ?? []); setNote(e?.note ?? ''); setPhoto(e?.photo ?? null); setErr(''); setCustom('');
  };
  useEffect(() => { if (visible) load(entry, startDate); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [visible, entry?.id, startDate]);

  const known = useMemo(() => { const s = new Set(PRESET_TAGS); entries.forEach(e => e.tags.forEach(t => s.add(t))); tags.forEach(t => s.add(t)); return [...s]; }, [entries, tags]);
  const toggle = (t: string) => setTags(p => (p.includes(t) ? p.filter(x => x !== t) : [...p, t]));
  const addCustom = () => { const t = custom.trim().slice(0, 24); if (!t) return; if (!tags.some(x => x.toLowerCase() === t.toLowerCase())) setTags([...tags, t]); setCustom(''); };
  const pickDate = (d: string) => {
    setCal(false);
    if (locked) return;
    if (d > today) return;
    // A different day always starts a separate check-in; never reuse the previous entry id.
    if (d !== date) load(null, d);
  };
  async function addPhoto() {
    if (locked) return; setPhotoBusy(true);
    const mine = token.current;
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (!r.canceled && r.assets[0]) {
        const saved = await saveReasonPhoto(r.assets[0].uri);
        if (mine === token.current) setPhoto(saved);
      }
    } catch (e) { if (mine === token.current) setErr(errMsg(e)); } finally { if (mine === token.current) setPhotoBusy(false); }
  }
  async function save() {
    if (locked) return;
    if (!mood) { setErr('Pick how the day felt.'); return; }
    setBusy(true); setErr('');
    try { await saveMood({ date, mood: mood as MoodKey, tags, note: note.trim(), photo }, id); haptic(settings.haptics, 'success'); token.current++; onClose(); }
    catch (e) { setErr(errMsg(e)); haptic(settings.haptics, 'warn'); } finally { setBusy(false); }
  }
  async function doDelete() {
    if (!id || busy) return;
    setBusy(true); setErr('');
    try { await deleteMood(id); setConfirmDel(false); token.current++; onClose(); }
    catch (e) { setErr(errMsg(e)); setConfirmDel(false); } finally { setBusy(false); }
  }
  const box = { borderRadius: 16, backgroundColor: c.card, borderWidth: 1, borderColor: c.border, color: c.foreground, fontFamily: 'Inter_400Regular', fontSize: 15 } as const;
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={guardedClose}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#0008' }} onPress={guardedClose} />
        <View style={{ maxHeight: '92%', backgroundColor: c.background, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingTop: 10 }} testID="mood-editor">
          <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: c.border, marginBottom: 10 }} />
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: bottom + 24 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <T v="h2" style={{ flex: 1 }}>{id ? 'Edit check-in' : 'New check-in'}</T>
              <Tap onPress={guardedClose} hitSlop={10} testID="mood-close" disabled={locked}><Feather name="x" size={22} color={c.mutedForeground} /></Tap>
            </View>
            <Tap onPress={() => !locked && setCal(true)} disabled={locked} testID="mood-date" style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 16, backgroundColor: c.card, borderWidth: 1, borderColor: c.border }}>
              <Feather name="calendar" size={18} color={c.primary} />
              <T v="h3" style={{ flex: 1 }}>{prettyDate(date)}</T>
              <T v="small" muted>Change</T>
            </Tap>
            <T v="small" muted style={{ marginTop: 6 }}>{created ? `Recorded at ${timeOf(created)}. ` : 'A new check-in is added each time you save. '}Changing the day saves this as a separate check-in and leaves the original untouched.</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 16 }}>
              {MOODS.map(m => (
                <Pressable key={m.v} disabled={locked} onPress={() => { setMood(m.v); haptic(settings.haptics, 'select'); }} testID={`mood-${m.v}`} accessibilityLabel={m.label}
                  accessibilityRole="button" accessibilityState={{ selected: mood === m.v, disabled: locked }}
                  style={{ width: '32%', flexGrow: 1, minHeight: 88, alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: 18, backgroundColor: mood === m.v ? m.color + '33' : c.secondary, borderWidth: 2, borderColor: mood === m.v ? m.color : 'transparent' }}>
                  <MoodFace mood={m.v} size={28} />
                  <T v="small" muted={mood !== m.v} style={{ fontSize: 11, marginTop: 2 }}>{m.label}</T>
                </Pressable>
              ))}
            </View>
            <T v="label" muted style={{ marginTop: 20, marginBottom: 8 }}>Tags</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {known.map(t => <Chip key={t} label={t} disabled={locked} selected={tags.includes(t)} onPress={() => toggle(t)} />)}
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <TextInput value={custom} onChangeText={setCustom} placeholder="Add your own tag" placeholderTextColor={c.mutedForeground} onSubmitEditing={addCustom} returnKeyType="done" testID="mood-custom-tag" editable={!locked} style={[box, { flex: 1, height: 44, paddingHorizontal: 14 }]} />
              <Button label="Add" variant="soft" onPress={addCustom} disabled={!custom.trim()} testID="mood-add-tag" />
            </View>
            <T v="label" muted style={{ marginTop: 20, marginBottom: 8 }}>Note</T>
            <AIWritingField context={{ kind: 'journal' }} enabled={visible && !locked} value={note} onChangeText={setNote}
              emptyLabel="Your note (optional)" accessibilityLabel="Journal note" testID="mood-note" editable={!locked}
              style={[box, { minHeight: 110, padding: 14, textAlignVertical: 'top' }]} />
            <T v="label" muted style={{ marginTop: 20, marginBottom: 8 }}>Photo</T>
            {photo ? (
              <View>
                <Image source={{ uri: photo }} style={{ width: '100%', height: 180, borderRadius: 18, backgroundColor: c.muted }} />
                <Button label="Remove photo" icon="trash-2" variant="soft" onPress={() => setPhoto(null)} disabled={locked} style={{ marginTop: 8 }} testID="mood-remove-photo" />
              </View>
            ) : <Button label={photoBusy ? 'Adding…' : 'Add a photo'} icon="image" variant="soft" onPress={() => void addPhoto()} disabled={photoBusy} testID="mood-add-photo" />}
            {err ? <T v="small" color={c.destructive} style={{ marginTop: 14 }} testID="mood-error">{err}</T> : null}
            <Button label={busy ? 'Saving…' : id ? 'Save changes' : 'Save entry'} icon="check" onPress={() => void save()} disabled={locked} style={{ marginTop: 18 }} testID="mood-save" />
            {id ? <Button label="Delete entry" icon="trash-2" variant="danger" onPress={() => setConfirmDel(true)} disabled={locked} style={{ marginTop: 10 }} testID="mood-delete" /> : null}
          </ScrollView>
        </View>
        {confirmDel ? (
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#000A', alignItems: 'center', justifyContent: 'center', padding: 28 }} testID="mood-delete-dialog">
            <View style={{ width: '100%', maxWidth: 340, padding: 20, borderRadius: 24, backgroundColor: c.background, gap: 12 }}>
              <T v="h2">Delete this entry?</T>
              <T v="small" muted>The mood, tags, note and photo are removed. This cannot be undone.</T>
              <Button label={busy ? 'Deleting…' : 'Delete'} icon="trash-2" variant="danger" onPress={() => void doDelete()} disabled={busy} testID="mood-delete-confirm" />
              <Button label="Keep it" variant="soft" onPress={() => setConfirmDel(false)} disabled={busy} testID="mood-delete-cancel" />
            </View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
      <CalendarSheet visible={cal} today={today} current={date} onClose={() => setCal(false)} onPick={pickDate} />
    </Modal>
  );
}
