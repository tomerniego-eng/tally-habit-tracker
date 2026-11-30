import React, { useRef, useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { useQuit } from '@/hooks/useQuit';
import { Button, T, Tap, errMsg, useBottom } from '@/components/ui';
import { quitTrackerTitle } from '@/lib/quitPresentation';
import type { QuitTracker } from '@/lib/quitTypes';

type Mode = 'menu' | 'archive' | 'delete';

export function TrackerMenuTrigger({ tracker: t, onPress }: { tracker: Pick<QuitTracker, 'id' | 'name' | 'type'>; onPress: () => void }) {
  const c = useColors();
  return (
    <Tap onPress={onPress} hitSlop={6} testID={`menu-${t.id}`} accessibilityRole="button" accessibilityLabel={`More actions for ${quitTrackerTitle(t)}`} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <Feather name="more-horizontal" size={22} color={c.mutedForeground} />
    </Tap>
  );
}

export function TrackerActionsSheet({ trackerId, onClose }: { trackerId: string | null; onClose: () => void }) {
  const c = useColors(); const q = useQuit(); const bottom = useBottom();
  const [mode, setMode] = useState<Mode>('menu');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const lock = useRef(false);
  const t = trackerId ? q.trackers.find(x => x.id === trackerId) : undefined;
  const close = () => { if (lock.current) return; setMode('menu'); setErr(''); onClose(); };
  const run = async (fn: () => Promise<unknown>) => {
    if (lock.current) return;
    lock.current = true; setBusy(true); setErr('');
    try { await fn(); lock.current = false; setBusy(false); setMode('menu'); onClose(); }
    catch (e) { lock.current = false; setBusy(false); setErr(errMsg(e)); }
  };
  const item = (icon: keyof typeof Feather.glyphMap, label: string, onPress: () => void, testID: string, danger?: boolean) => (
    <Tap onPress={onPress} testID={testID} accessibilityRole="button" style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 4 }}>
      <Feather name={icon} size={19} color={danger ? c.destructive : c.foreground} />
      <T v="h3" color={danger ? c.destructive : undefined}>{label}</T>
    </Tap>
  );
  const title = t ? quitTrackerTitle(t) : '';
  return (
    <Modal visible={!!t} transparent animationType="fade" onRequestClose={close}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)' }} onPress={close} accessibilityLabel="Close menu" />
        {t ? (
          <View accessibilityViewIsModal style={{ backgroundColor: c.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: bottom + 20, gap: 8, borderWidth: 1, borderColor: c.border }}>
            <T v="label" muted numberOfLines={2}>{title}</T>
            {mode === 'menu' ? (
              <>
                {!t.archived ? item('edit-2', 'Edit', () => { close(); router.push(`/quit/edit?id=${t.id}` as never); }, `menu-edit-${t.id}`) : null}
                {t.archived
                  ? item('rotate-ccw', 'Restore', () => void run(() => q.archiveTracker(t.id, false)), `menu-restore-${t.id}`)
                  : item('archive', 'Archive', () => setMode('archive'), `menu-archive-${t.id}`)}
                {item('trash-2', 'Delete permanently', () => setMode('delete'), `menu-delete-${t.id}`, true)}
                {err ? <T v="small" color={c.destructive}>{err}</T> : null}
              </>
            ) : null}
            {mode === 'archive' ? (
              <>
                <T v="h2" numberOfLines={3}>Archive {title}?</T>
                <T v="body" muted>It is hidden from this list. Your history is kept. Restore it from Archived trackers on the Quit page.</T>
                {err ? <T v="small" color={c.destructive}>{err}</T> : null}
                <Button label={busy ? 'Archiving…' : 'Archive'} icon="archive" disabled={busy} testID={`archive-${t.id}`} onPress={() => void run(() => q.archiveTracker(t.id, true))} />
                <Button label="Cancel" variant="ghost" disabled={busy} onPress={() => setMode('menu')} />
              </>
            ) : null}
            {mode === 'delete' ? (
              <>
                <T v="h2" color={c.destructive} numberOfLines={3}>Delete {title}?</T>
                <T v="body">This permanently removes the tracker, all attempts, milestones, urges, daily check-ins and notes. It cannot be undone. Archive instead to keep history.</T>
                {err ? <T v="small" color={c.destructive}>{err}</T> : null}
                <Button label={busy ? 'Deleting…' : 'Delete permanently'} icon="trash-2" variant="danger" disabled={busy} testID={`delete-confirm-${t.id}`} onPress={() => void run(() => q.deleteTracker(t.id))} />
                <Button label="Cancel" variant="ghost" disabled={busy} testID={`delete-cancel-${t.id}`} onPress={() => setMode('menu')} />
              </>
            ) : null}
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

/** Self-contained trigger + sheet (used where cards never reorder, e.g. Archived). */
export function TrackerMenu({ tracker }: { tracker: QuitTracker }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <TrackerMenuTrigger tracker={tracker} onPress={() => setOpen(true)} />
      <TrackerActionsSheet trackerId={open ? tracker.id : null} onClose={() => setOpen(false)} />
    </>
  );
}
