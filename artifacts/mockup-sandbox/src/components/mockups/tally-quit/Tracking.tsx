import './_group.css';
import React, { useState } from 'react';
import { View } from './_native';
import { router } from './_stubs';
import { Feather } from './_stubs';
import { Alert } from './_stubs';
import { useColors } from './_theme';
import { useQuit } from './_stubs';
import { Button, Card, IconButton, Skeleton, T, Tap, errMsg, haptic, useTop } from './_ui';
import { KeyboardAwareScrollViewCompat } from './_stubs';
import { Counter, Row, money, nextFormat, trackerFormat, useNow } from './_parts';
import { formatReclaimedTime, quitTrackingLabel } from './_quitPresentation';
import { milestones, savings } from './_quit';

export default function QuitTab() {
  const c = useColors(); const top = useTop();
  const q = useQuit(); const now = useNow();
  const [organise, setOrganise] = useState(false);
  const fail = (e: unknown) => Alert.alert('Could not save', errMsg(e));
  const active = q.trackers.filter(t => !t.archived).sort((a, b) => a.order - b.order);
  const archived = q.trackers.filter(t => t.archived).length;
  const due = q.urges.filter(u => u.followUp === null && u.followUpAt > 0 && u.followUpAt <= now).slice(-3);
  const go = (p: string) => router.push(p as never);
  const move = (i: number, d: number) => {
    const ids = active.map(t => t.id); const j = i + d; if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    q.reorderTrackers([...ids, ...q.trackers.filter(t => t.archived).map(t => t.id)]).catch(fail);
  };
  return (
    <KeyboardAwareScrollViewCompat bottomOffset={30} style={{ flex: 1, backgroundColor: c.background }} contentContainerStyle={{ paddingTop: top + 16, paddingHorizontal: 20, paddingBottom: 130, gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <T v="title" style={{ flex: 1 }}>Quit</T>
        <IconButton name="bar-chart-2" onPress={() => go('/quit/insights')} testID="quit-insights" label="Insights" />
        <IconButton name="book-open" onPress={() => go('/quit/library')} testID="quit-library" label="Tips" />
        <IconButton name={organise ? 'check' : 'sliders'} onPress={() => setOrganise(!organise)} testID="quit-organise" label="Organise trackers" />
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
          {active.length === 0 ? (
            <Card style={{ gap: 10, paddingVertical: 22 }} testID="quit-empty">
              <T v="h2">No trackers yet</T>
              <T v="body" muted>Add a habit you have quit. Set the quit date and time, and Tally counts elapsed time from there. Spend and time per day are optional.</T>
              <Button label="Add a tracker" icon="plus" onPress={() => go('/quit/edit')} testID="add-tracker" />
            </Card>
          ) : active.map((t, i) => (
              <Card key={t.id} testID={`tracker-${t.id}`} style={{ gap: 8, borderLeftWidth: 5, borderLeftColor: t.color }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Tap onPress={() => go(`/quit/${t.id}`)} accessibilityRole="button" accessibilityLabel={`${t.name}, details and history`} style={{ flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <T v="h2">{t.icon}</T>
                  <View style={{ flex: 1 }}>
                    <T v="h3" numberOfLines={1}>{t.name}</T>
                    <T v="label" color={c.primary} numberOfLines={1}>{quitTrackingLabel(t.type)}</T>
                  </View>
                  </Tap>
                  {organise ? (
                    <View style={{ flexDirection: 'row' }}>
                      <IconButton name="arrow-up" size={18} onPress={() => move(i, -1)} testID={`up-${t.id}`} label="Move up" />
                      <IconButton name="arrow-down" size={18} onPress={() => move(i, 1)} testID={`down-${t.id}`} label="Move down" />
                      <IconButton name="archive" size={18} testID={`archive-${t.id}`} label="Archive" onPress={() => Alert.alert(`Archive ${t.name}?`, 'It is hidden from this list. Your history is kept and you can restore it in Settings.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Archive', onPress: () => q.archiveTracker(t.id, true).catch(fail) }])} />
                    </View>
                  ) : null}
                </View>
                <Counter tracker={t} now={now} format={trackerFormat(t, q)} hero onCycle={() => q.setFormat(t.id, nextFormat(trackerFormat(t, q))).catch(fail)} />
                {(() => {
                  const ms = milestones(t, now); const pct = Math.floor(ms.progress * 100);
                  return (
                    <View style={{ gap: 5 }} accessible accessibilityLabel={`Next milestone ${ms.next.label}, ${pct} percent`}>
                      <View style={{ height: 4, borderRadius: 2, backgroundColor: c.muted, overflow: 'hidden' }}>
                        <View style={{ height: 4, width: `${pct}%`, backgroundColor: t.color }} />
                      </View>
                      <T v="small" muted numberOfLines={1}>Next: {ms.next.label} · {pct}%</T>
                    </View>
                  );
                })()}
                {t.spend > 0 || t.minutesPerDay > 0 ? (() => {
                  const sv = savings(t, now);
                  return (
                    <View style={{ flexDirection: 'row', gap: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: c.border }}>
                      {t.spend > 0 ? <View style={{ flex: 1 }}><T v="label" muted>Money saved</T><T v="h3" numberOfLines={1} adjustsFontSizeToFit>{money(sv.saved, q.settings.currency)}</T></View> : null}
                      {t.minutesPerDay > 0 ? <View style={{ flex: 1 }}><T v="label" muted>Time saved</T><T v="h3" numberOfLines={1} adjustsFontSizeToFit>{formatReclaimedTime(sv.reclaimedHours)}</T></View> : null}
                    </View>
                  );
                })() : null}
                <Tap onPress={() => go(`/quit/${t.id}`)} accessibilityRole="button" accessibilityLabel={`Details and history for ${t.name}`} testID={`details-${t.id}`} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, paddingTop: 2 }}>
                  <T v="small" muted numberOfLines={1}>Since {new Date(t.quitAt).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})}</T>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <T v="small" color={c.primary}>Details and history</T>
                    <Feather name="chevron-right" size={16} color={c.primary} />
                  </View>
                </Tap>
              </Card>
          ))}
          {active.length ? <Button label="Add a tracker" icon="plus" variant="soft" onPress={() => go('/quit/edit')} testID="add-tracker" /> : null}
          {active.length ? <Button label="Feeling an urge?" icon="life-buoy" variant="soft" style={{ minHeight: 48 }} testID="sos-button"
            onPress={() => go(`/quit/sos?trackerId=${active[0].id}`)} /> : null}
          {archived ? <Card><Row icon="archive" label="Archived trackers" right={String(archived)} onPress={() => go('/quit/archived')} testID="quit-archived" /></Card> : null}
        </>
      )}
    </KeyboardAwareScrollViewCompat>
  );
}
