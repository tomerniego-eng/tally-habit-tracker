import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, View } from 'react-native';
import { InlineQuitDragList } from '@/components/quit/InlineQuitDragList';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useQuit } from '@/hooks/useQuit';
import { Button, Card, T, errMsg, haptic } from '@/components/ui';
import { Field, useNow } from '@/components/quit/parts';
import { quitCheckInStatus } from '@/lib/quitCheckIns';
import { quitTrackerTitle } from '@/lib/quitPresentation';

type UndoTarget = { trackerId: string; name: string; date: string; attemptId: string; confirmedAt: number };
type NoteTarget = { trackerId: string; name: string; date: string; attemptId: string; initial: string };

type Scroll = { scrollRef?: React.RefObject<ScrollView | null>; scrollOffsetRef?: React.RefObject<number>; scrollMaxRef?: React.RefObject<number>; onDragStateChange?: (d: boolean) => void };
export function DailyQuitCheckIns({ date, scrollRef, scrollOffsetRef, scrollMaxRef, onDragStateChange }: { date: string } & Scroll) {
  const c = useColors(); const q = useQuit(); const now = useNow();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ id: string; msg: string } | null>(null);
  const [target, setTarget] = useState<NoteTarget | null>(null);
  const [text, setText] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [noteErr, setNoteErr] = useState('');
  const [order, setOrder] = useState<string[] | null>(null);
  const [reorderErr, setReorderErr] = useState('');
  const saving = useRef(false);
  const [undoTarget, setUndoTarget] = useState<UndoTarget | null>(null);
  const [undoErr, setUndoErr] = useState('');
  const [undoing, setUndoing] = useState(false);
  const undoLock = useRef(false);
  const live = useRef({ q, now }); live.current = { q, now };
  const base = q.trackers.filter(t => !t.archived).sort((a, b) => a.order - b.order)
    .map(t => ({ t, s: quitCheckInStatus(q, t, date, now, q.settings) })).filter(r => r.s.applicable);
  const byId = new Map(base.map(r => [r.t.id, r]));
  const rows = order && order.length === base.length && order.every(id => byId.has(id)) ? order.map(id => byId.get(id)!) : base;
  if (!q.ready || rows.length === 0) return null;

  const openNote = (t: { id: string; name: string }, s: { attemptId: string; record?: { note?: string } }) => {
    setText(s.record?.note ?? ''); setNoteErr(''); setTarget({ trackerId: t.id, name: t.name, date, attemptId: s.attemptId, initial: s.record?.note ?? '' });
  };
  async function confirm(t: { id: string; name: string }) {
    setBusy(t.id); setError(null);
    try {
      await q.confirmQuitDay(t.id, date, true);
      haptic(q.settings.haptics, 'success');
    } catch (e) { setError({ id: t.id, msg: errMsg(e) }); } finally { setBusy(null); }
  }
  const openUndo = (t: { id: string; name: string }, s: { attemptId: string; record?: { confirmedAt: number } }) => {
    if (busy || undoTarget || savingNote || target || !s.record) return;
    setUndoErr(''); setUndoTarget({ trackerId: t.id, name: t.name, date, attemptId: s.attemptId, confirmedAt: s.record.confirmedAt });
  };
  async function undo() {
    const u = undoTarget; if (!u || undoLock.current) return;
    undoLock.current = true; setUndoing(true); setUndoErr('');
    try {
      const { q: lq, now: ln } = live.current;
      const tr = lq.trackers.find(x => x.id === u.trackerId);
      const st = tr ? quitCheckInStatus(lq, tr, u.date, ln, lq.settings) : null;
      if (!st || !st.record?.refrained || st.attemptId !== u.attemptId || st.record.confirmedAt !== u.confirmedAt) {
        setUndoErr('This confirmation has changed since you opened this. Nothing was removed.'); return;
      }
      await lq.confirmQuitDay(u.trackerId, u.date, false);
      setUndoTarget(null);
    } catch (e) { setUndoErr(errMsg(e)); } finally { undoLock.current = false; setUndoing(false); }
  }
  async function reorder(ids: string[]) {
    if (saving.current || busy || savingNote || target || undoTarget) return;
    saving.current = true; setOrder(ids); setReorderErr('');
    try { await q.reorderVisibleTrackers(ids); }
    catch (e) { setReorderErr(errMsg(e)); }
    finally { saving.current = false; setOrder(null); }
  }
  const moveVisible = (id: string, direction: -1 | 1) => {
    if (saving.current || busy || savingNote || target || undoTarget) return;
    const ids = rows.map(r => r.t.id), from = ids.indexOf(id), to = from + direction;
    if (from < 0 || to < 0 || to >= ids.length) return;
    [ids[from], ids[to]] = [ids[to], ids[from]];
    void reorder(ids);
  };
  async function saveNote() {
    if (!target) return;
    setSavingNote(true); setNoteErr('');
    try { await q.saveQuitDayNote(target.trackerId, target.date, target.attemptId, text.trim()); setTarget(null); }
    catch (e) { setNoteErr(errMsg(e)); } finally { setSavingNote(false); }
  }

  return (
    <View style={{ marginTop: 22, gap: 10 }} testID="quit-checkins">
      <T v="label" muted style={{ marginLeft: 4 }}>Quit check-ins</T>
      {rows[0] && !rows[0].s.isToday ? <T v="small" muted>Record whether you refrained on this selected day. This does not change your quit counters.</T> : null}
      {reorderErr ? <T v="small" color={c.destructive}>{reorderErr}</T> : null}
      <InlineQuitDragList data={rows} keyExtractor={r => r.t.id} onDragEnd={e => void reorder(e.data.map(r => r.t.id))} onDragStateChange={onDragStateChange}
        canStartDrag={() => !saving.current && !busy && !savingNote && !target && !undoTarget} scrollRef={scrollRef} scrollOffsetRef={scrollOffsetRef} scrollMaxRef={scrollMaxRef} gap={10}
        renderItem={({ item: { t, s }, handle }) => {
        const done = !!s.record?.refrained;
        const at = s.record?.confirmedAt ? new Date(s.record.confirmedAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false }) : '';
        const isBusy = busy === t.id; const lockedUi = !!busy || !!undoTarget;
        const dayLabel = new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
        return (
          <Card key={t.id} style={{ gap: 10, borderLeftWidth: 5, borderLeftColor: t.color, ...(done ? { backgroundColor: t.color + '14', borderColor: t.color + '44' } : null) }} testID={`checkin-${t.id}`}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <T v="h3">{t.icon}</T>
              <T v="h2" style={{ flex: 1 }} numberOfLines={2}>{quitTrackerTitle(t)}</T>
              {handle ? <View {...handle} testID={`drag-${t.id}`} accessible accessibilityRole="adjustable"
                accessibilityLabel={`Hold and drag ${quitTrackerTitle(t)} to reorder`}
                accessibilityActions={[{ name: 'decrement', label: 'Move up' }, { name: 'increment', label: 'Move down' }]}
                onAccessibilityAction={e => { if (e.nativeEvent.actionName === 'decrement') moveVisible(t.id, -1); else if (e.nativeEvent.actionName === 'increment') moveVisible(t.id, 1); }}
                style={{ width: 44, height: 44, marginRight: -8, alignItems: 'center', justifyContent: 'center' }}>
                <Feather name="menu" size={20} color={c.mutedForeground} /></View> : null}
            </View>
            {done ? (
              <>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }} accessible accessibilityRole="text"
                  accessibilityLabel={s.isToday ? `Refrained today${at ? `, confirmed at ${at}` : ''}` : `Refrained on ${dayLabel}`}>
                  <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.color, alignItems: 'center', justifyContent: 'center' }}>
                    <Feather name="check" size={22} color={c.primaryForeground} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T v="h3">{s.isToday ? 'Refrained today' : `Refrained on ${dayLabel}`}</T>
                    <T v="small" muted>{s.isToday ? (at ? `Confirmed at ${at}` : 'Confirmed') : `Recorded ${new Date(s.record!.confirmedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}${at ? ` at ${at}` : ''}`}</T>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 4 }}>
                    <Feather name="star" size={12} color={t.color} /><Feather name="star" size={8} color={t.color} style={{ opacity: 0.6, marginTop: 8 }} />
                  </View>
                </View>
                {s.record?.note ? <T v="small" muted>{s.record.note}</T> : null}
                {s.canUndo ? (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Button label={s.record?.note ? 'Edit note' : 'Add a note'} variant="soft" icon="edit-3" style={{ flex: 1 }} disabled={lockedUi} onPress={() => openNote(t, s)} testID={`checkin-note-${t.id}`} />
                    <Button label="Undo" variant="ghost" icon="rotate-ccw" style={{ flex: 1 }} disabled={lockedUi} onPress={() => openUndo(t, s)} testID={`checkin-undo-${t.id}`} />
                  </View>
                ) : null}
              </>
            ) : s.canConfirm ? (
              <Button label={isBusy ? 'Saving…' : 'Yes, I refrained'} icon="check" tint={t.color} disabled={lockedUi} onPress={() => void confirm(t)} testID={`checkin-yes-${t.id}`} />
            ) : (
              <T v="small" muted>{s.isToday ? (s.locked ? `Confirmation opens at ${s.unlockLabel}.` : s.reason) : 'No confirmation was recorded for this day.'}</T>
            )}
            {!done && s.record?.note ? <T v="small" muted>{s.record.note}</T> : null}
            {error?.id === t.id ? <T v="small" color={c.destructive}>{error.msg}</T> : null}
          </Card>
        );
      }} />
       <Modal visible={!!target} transparent animationType="fade" onRequestClose={() => { if (!savingNote) setTarget(null); }}>
         <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, justifyContent: 'center', padding: 20, backgroundColor: c.foreground + '66' }}>
          <View style={{ padding: 20, borderRadius: 24, backgroundColor: c.card, gap: 12 }} accessibilityViewIsModal>
            <T v="h2">{target?.initial ? 'Edit your note' : 'Want to review?'}</T>
            <T v="small" muted>{`Optional. A few words about ${target?.name ?? 'today'}. Your confirmation is saved either way.`}</T>
             {target ? <T v="small" muted>{`For ${new Date(`${target.date}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`}</T> : null}
             <Field value={text} onChangeText={setText} multiline editable={!savingNote} maxLength={10000} placeholder="Add a note about this day…" testID="checkin-note-input" />
            {noteErr ? <T v="small" color={c.destructive}>{noteErr}</T> : null}
             <Button label={savingNote ? 'Saving…' : 'Save note'} disabled={savingNote || (!text.trim() && !target?.initial)} onPress={() => void saveNote()} testID="checkin-note-save" />
            <Button label={target?.initial ? 'Cancel' : 'Skip'} variant="ghost" disabled={savingNote} onPress={() => setTarget(null)} testID="checkin-note-skip" />
          </View>
        </KeyboardAvoidingView>
      </Modal>
      <Modal visible={!!undoTarget} transparent animationType="fade" onRequestClose={() => { if (!undoing) setUndoTarget(null); }}>
        <View style={{ flex: 1, justifyContent: 'center', padding: 20, backgroundColor: c.foreground + '66' }}>
          <View style={{ padding: 20, borderRadius: 24, backgroundColor: c.card, gap: 12 }} accessibilityViewIsModal testID="checkin-undo-dialog">
            <T v="h2">Undo confirmation?</T>
            <T v="body" muted>This only removes this day's confirmation. Your note stays saved and your quit counter does not change.</T>
            {undoTarget ? <T v="small" muted>{`${undoTarget.name} · ${new Date(`${undoTarget.date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}`}</T> : null}
            {undoErr ? <T v="small" color={c.destructive}>{undoErr}</T> : null}
            <Button label={undoing ? 'Undoing…' : 'Undo confirmation'} icon="rotate-ccw" disabled={undoing} onPress={() => void undo()} testID="checkin-undo-confirm" />
            <Button label="Keep confirmation" variant="ghost" disabled={undoing} onPress={() => setUndoTarget(null)} testID="checkin-undo-cancel" />
          </View>
        </View>
      </Modal>
    </View>
  );
}
