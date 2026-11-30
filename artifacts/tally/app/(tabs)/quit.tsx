import React, { useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { router } from 'expo-router';
import { Alert } from '@/lib/alerts';
import { useColors } from '@/hooks/useColors';
import { useQuit } from '@/hooks/useQuit';
import { Button, Card, IconButton, Skeleton, T, errMsg, haptic, useTop } from '@/components/ui';
import { TrackerActionsSheet } from '@/components/quit/TrackerMenu';
import { QuitDragList } from '@/components/quit/QuitDragList';
import { QuitTrackerCard } from '@/components/quit/QuitTrackerCard';
import { Row, useNow } from '@/components/quit/parts';
import type { QuitTracker } from '@/lib/quitTypes';

export default function QuitTab() {
  const c = useColors(); const top = useTop();
  const q = useQuit(); const now = useNow();
  const fail = (e: unknown) => Alert.alert('Could not save', errMsg(e));
  const stored = q.trackers.filter(t => !t.archived).sort((a, b) => a.order - b.order);
  const [localIds, setLocalIds] = useState<string[] | null>(null);
  const [orderErr, setOrderErr] = useState('');
  const pending = useRef(false);
  const active: QuitTracker[] = localIds
    ? localIds.map(id => stored.find(t => t.id === id)).filter((t): t is QuitTracker => !!t)
    : stored;
  const archived = q.trackers.filter(t => t.archived).length;
  const due = q.urges.filter(u => u.followUp === null && u.followUpAt > 0 && u.followUpAt <= now).slice(-3);
  const go = (p: string) => router.push(p as never);
  const [menuId, setMenuId] = useState<string | null>(null);
  const persist = async (run: () => Promise<unknown>) => {
    pending.current = true; setOrderErr('');
    try { await run(); } catch (e) { setOrderErr(errMsg(e)); Alert.alert('Could not reorder', errMsg(e)); }
    finally { pending.current = false; setLocalIds(null); }
  };
  const onDragEnd = ({ data }: { data: QuitTracker[] }) => {
    if (pending.current) return;
    const ids = data.map(t => t.id);
    if (ids.join() === stored.map(t => t.id).join()) return;
    setLocalIds(ids);
    void persist(() => q.reorderTrackers(ids));
  };
  const onMove = (id: string, d: -1 | 1) => {
    if (pending.current) return;
    void persist(() => q.moveTracker(id, d));
  };
  const header = (
    <View style={{ gap: 14, paddingBottom: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <T v="title" style={{ flex: 1 }}>Quit</T>
        <IconButton name="bar-chart-2" onPress={() => go('/quit/insights')} testID="quit-insights" label="Insights" />
      </View>
      {!q.ready ? <><Skeleton h={160} /><Skeleton h={160} /></> : (
        <>
          {due.map(u => {
            const t = q.trackers.find(x => x.id === u.trackerId);
            return (
              <Card key={u.id} style={{ gap: 10 }} testID={`followup-${u.id}`}>
                <T v="h3">Did it pass?</T>
                <T v="small" muted>Your urge for {t?.name ?? 'a habit'} at intensity {u.intensity}. No wrong answer.</T>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button label="It passed" variant="primary" style={{ flex: 1 }} testID={`followup-yes-${u.id}`} onPress={() => { haptic(q.settings.haptics, 'success'); q.answerUrge(u.id, true).catch(fail); }} />
                  <Button label="Not yet" variant="soft" style={{ flex: 1 }} testID={`followup-no-${u.id}`} onPress={() => q.answerUrge(u.id, false).catch(fail)} />
                </View>
                <Button label="See what to try" variant="ghost" onPress={() => go(`/quit/urge?trackerId=${u.trackerId}&urgeId=${u.id}`)} />
              </Card>
            );
          })}
          {orderErr ? <T v="small" color={c.destructive} testID="reorder-error">{orderErr}</T> : null}
          {active.length === 0 ? (
            <Card style={{ gap: 10, paddingVertical: 22 }} testID="quit-empty">
              <T v="h2">No trackers yet</T>
              <T v="body" muted>Add a habit you have quit. Set the quit date and time, and Tally counts elapsed time from there. Spend and time per day are optional.</T>
              <Button label="Add a tracker" icon="plus" onPress={() => go('/quit/edit')} testID="add-tracker" />
            </Card>
          ) : null}
        </>
      )}
    </View>
  );
  const footer = q.ready ? (
    <View style={{ gap: 14 }}>
      {active.length ? <Button label="Add a tracker" icon="plus" variant="soft" onPress={() => go('/quit/edit')} testID="add-tracker" /> : null}
      {archived ? <Card><Row icon="archive" label="Archived trackers" right={String(archived)} onPress={() => go('/quit/archived')} testID="quit-archived" /></Card> : null}
    </View>
  ) : null;
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <QuitDragList<QuitTracker>
        canStartDrag={() => !pending.current}
        data={q.ready ? active : []}
        keyExtractor={t => t.id}
        onDragEnd={onDragEnd}
        activationDistance={Platform.OS === 'web' ? 4 : 8}
        autoscrollThreshold={80}
        autoscrollSpeed={200}
        containerStyle={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: top + 16, paddingLeft: 20, paddingRight: 20, paddingBottom: 130 }}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        renderItem={({ item, drag, isActive }) => (
          <QuitTrackerCard t={item} q={q} now={now} drag={() => { if (!pending.current) drag(); }} isActive={isActive} canDrag={active.length > 1}
            onOpen={() => go(`/quit/${item.id}`)} onMenu={() => setMenuId(item.id)} onSos={() => go(`/quit/sos?trackerId=${item.id}`)}
            onMove={d => onMove(item.id, d)} onFormatError={fail} />
        )}
      />
      <TrackerActionsSheet trackerId={menuId} onClose={() => setMenuId(null)} />
    </View>
  );
}
