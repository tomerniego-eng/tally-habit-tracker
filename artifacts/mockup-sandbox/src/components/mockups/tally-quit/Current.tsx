import './_group.css';
import React, { useState } from 'react';
import { View } from './_native';
import { router } from './_stubs';
import { Alert } from './_stubs';
import { useColors } from './_theme';
import { useQuit } from './_stubs';
import { Button, Card, Chip, IconButton, Skeleton, T, Tap, errMsg, haptic, useTop } from './_ui';
import { KeyboardAwareScrollViewCompat } from './_stubs';
import { Counter, QuoteCard, Row, nextFormat, trackerFormat, useDailyQuote, useNow } from './_parts';

export default function QuitTab() {
  const c = useColors(); const top = useTop();
  const q = useQuit(); const now = useNow();
  const quote = useDailyQuote();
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
        <IconButton name="book-open" onPress={() => go('/quit/library')} testID="quit-library" label="Tips and quotes" />
        <IconButton name={organise ? 'check' : 'sliders'} onPress={() => setOrganise(!organise)} testID="quit-organise" label="Organise trackers" />
      </View>
      {!q.ready ? <><Skeleton h={160} /><Skeleton h={160} /></> : (
        <>
          <QuoteCard quote={quote} label="Today" />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button label="Log an urge" icon="edit-3" variant="soft" style={{ flex: 1 }} testID="log-urge" disabled={!active.length}
              onPress={() => go(active.length === 1 ? `/quit/urge?trackerId=${active[0].id}` : '/quit/urge')} />
            <Button label="SOS" icon="life-buoy" tint={c.destructive} style={{ flex: 1 }} testID="sos-button" disabled={!active.length}
              onPress={() => go(active.length ? `/quit/sos?trackerId=${active[0].id}` : '/quit/sos')} />
          </View>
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
            <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 28 }} testID="quit-empty">
              <T v="h2">Start from now</T>
              <T v="body" muted style={{ textAlign: 'center' }}>Track something you are letting go of. Your quit date can be any time in the past, even decades ago.</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
                {q.presets.slice(0, 6).map(p => <Chip key={p.type} label={`${p.icon} ${p.name}`} onPress={() => go(`/quit/edit?preset=${p.type}`)} />)}
              </View>
              <Button label="Add a tracker" icon="plus" onPress={() => go('/quit/edit')} testID="add-tracker" />
            </Card>
          ) : active.map((t, i) => (
            <Tap key={t.id} onPress={() => go(`/quit/${t.id}`)} testID={`tracker-${t.id}`}>
              <Card style={{ gap: 4, borderLeftWidth: 5, borderLeftColor: t.color }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <T v="h2">{t.icon}</T>
                  <T v="h3" style={{ flex: 1 }} numberOfLines={1}>{t.name}</T>
                  {organise ? (
                    <View style={{ flexDirection: 'row' }}>
                      <IconButton name="arrow-up" size={18} onPress={() => move(i, -1)} testID={`up-${t.id}`} label="Move up" />
                      <IconButton name="arrow-down" size={18} onPress={() => move(i, 1)} testID={`down-${t.id}`} label="Move down" />
                      <IconButton name="archive" size={18} testID={`archive-${t.id}`} label="Archive" onPress={() => Alert.alert(`Archive ${t.name}?`, 'It is hidden from this list. Your history is kept and you can restore it in Settings.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Archive', onPress: () => q.archiveTracker(t.id, true).catch(fail) }])} />
                    </View>
                  ) : null}
                </View>
                <Counter tracker={t} now={now} format={trackerFormat(t, q)} hero onCycle={() => q.setFormat(t.id, nextFormat(trackerFormat(t, q))).catch(fail)} />
                <T v="small" muted>Tap the numbers to change format</T>
              </Card>
            </Tap>
          ))}
          {active.length ? <Button label="Add a tracker" icon="plus" variant="soft" onPress={() => go('/quit/edit')} testID="add-tracker" /> : null}
          {archived ? <Card><Row icon="archive" label="Archived trackers" right={String(archived)} onPress={() => go('/quit/archived')} testID="quit-archived" /></Card> : null}
        </>
      )}
    </KeyboardAwareScrollViewCompat>
  );
}
