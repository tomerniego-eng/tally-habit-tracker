import React, { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Alert } from '@/lib/alerts';
import { useColors } from '@/hooks/useColors';
import { useQuit } from '@/hooks/useQuit';
import { Button, Card, Chip, ScreenHeader, T, errMsg, haptic, useBottom } from '@/components/ui';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { AlcoholWarning, Field, Label, NotifyBox, TipRow, ToggleRow, useNow } from '@/components/quit/parts';
import { rankTips } from '@/lib/quit';

export default function Urge() {
  const { trackerId, urgeId } = useLocalSearchParams<{ trackerId?: string; urgeId?: string }>();
  const q = useQuit(); const c = useColors(); const bottom = useBottom();
  const active = q.trackers.filter(t => !t.archived);
  const [tid, setTid] = useState<string | undefined>(trackerId ?? (active.length === 1 ? active[0].id : undefined));
  const [intensity, setIntensity] = useState(5);
  const [trg, setTrg] = useState<string[]>([]); const [custom, setCustom] = useState('');
  const [resisted, setResisted] = useState(true); const [note, setNote] = useState(''); const [busy, setBusy] = useState(false);
  const now = useNow(10000);
  const fail = (e: unknown) => Alert.alert('Could not save', errMsg(e));
  const urge = urgeId ? q.urges.find(u => u.id === urgeId) : undefined;
  const wrap = (children: React.ReactNode, title: string) => (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title={title} left="close" />
      <KeyboardAwareScrollViewCompat bottomOffset={30} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: bottom + 40, gap: 12 }}>{children}</KeyboardAwareScrollViewCompat>
    </View>
  );
  if (!q.ready) return wrap(null, 'Urge');

  if (urge) {
    const tr = q.trackers.find(t => t.id === urge.trackerId);
    const tips = tr ? rankTips(q.tips, q, tr, urge.triggers, urge.at).slice(0, 3) : [];
    return wrap(<>
      {tr ? <AlcoholWarning type={tr.type} /> : null}
      <T v="h2">What to do right now</T>
      <T v="small" muted>Matched to {tr?.name ?? 'this urge'}, your triggers and the time of day. Mark what helps and those rise to the top next time.</T>
      {tips.map(t => <TipRow key={t.id} tip={t} rating={q.tipRatings.find(r => r.urgeId === urge.id && r.tipId === t.id)?.helped} onRate={h => { haptic(q.settings.haptics, 'select'); q.rateTip(urge.id, t.id, h).catch(fail); }} />)}
      {urge.followUp === null && now < urge.followUpAt ? (
        <>
          <Card style={{ gap: 6 }} testID="urge-scheduled">
            <T v="h3">Check-in scheduled</T>
            <T v="small" muted>Tally will ask how it went in about 15 minutes (around {new Date(urge.followUpAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}). You can answer here or on the Quit tab once it is due.</T>
          </Card>
          <NotifyBox why="A notification can nudge you when the app is closed." />
        </>
      ) : urge.followUp === null ? (
        <>
          <Label>Did it pass?</Label>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button label="It passed" style={{ flex: 1 }} testID="urge-passed" onPress={() => q.answerUrge(urge.id, true).catch(fail)} />
            <Button label="Not yet" variant="soft" style={{ flex: 1 }} testID="urge-notyet" onPress={() => q.answerUrge(urge.id, false).catch(fail)} />
          </View>
        </>
      ) : <T v="body" muted>{urge.followUp === 'passed' ? 'Noted: it passed. That is real evidence you can ride these out.' : 'Noted: not yet. Try another tip, or open urge support.'}</T>}
      <Button label="Urge support" icon="life-buoy" variant="soft" onPress={() => router.replace(`/quit/sos?trackerId=${urge.trackerId}` as never)} testID="urge-sos" />
      <Button label="Done" variant="ghost" onPress={() => router.back()} testID="urge-done" />
    </>, 'Urge logged');
  }

  const toggle = (x: string) => setTrg(trg.includes(x) ? trg.filter(y => y !== x) : [...trg, x]);
  async function save() {
    if (!tid) { Alert.alert('Choose a tracker', 'Pick which habit this urge is about.'); return; }
    try { setBusy(true);
      const id = await q.logUrge({ trackerId: tid, intensity, triggers: trg, resisted, note: note.trim() });
      router.replace(`/quit/urge?trackerId=${tid}&urgeId=${id}` as never);
    } catch (e) { fail(e); } finally { setBusy(false); }
  }
  return wrap(<>
    {active.length !== 1 ? <><Label style={{ marginTop: 6 }}>Which one</Label><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{active.map(t => <Chip key={t.id} label={`${t.icon} ${t.name}`} selected={tid === t.id} color={t.color} onPress={() => setTid(t.id)} />)}</View></> : null}
    <Label style={{ marginTop: 6 }}>{`Intensity: ${intensity}`}</Label>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{Array.from({ length: 10 }, (_, i) => <Chip key={i} label={String(i + 1)} selected={intensity === i + 1} onPress={() => setIntensity(i + 1)} />)}</View>
    <Label>Triggers</Label>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {[...q.triggers, ...trg.filter(x => !q.triggers.includes(x))].map(x => <Chip key={x} label={x} selected={trg.includes(x)} onPress={() => toggle(x)} />)}
    </View>
    <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
      <Field value={custom} onChangeText={setCustom} placeholder="Add your own" style={{ flex: 1 }} testID="urge-custom" />
      <Chip label="Add" onPress={() => { const v = custom.trim().toLowerCase(); if (v && !trg.includes(v)) setTrg([...trg, v]); setCustom(''); }} />
    </View>
    <View style={{ marginTop: 18 }}><ToggleRow title="I resisted it" sub="Switch off if you gave in. No judgement either way." value={resisted} onChange={setResisted} testID="urge-resisted" /></View>
    <Label>Note</Label>
    <Field value={note} onChangeText={setNote} multiline placeholder="Optional" testID="urge-note" />
    <Button label={busy ? 'Saving…' : 'Log urge'} icon="check" onPress={() => void save()} disabled={busy} testID="urge-save" style={{ marginTop: 14 }} />
  </>, 'Log an urge');
}
