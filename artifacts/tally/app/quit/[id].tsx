import React, { useRef, useState } from 'react';
import { Image, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { Alert } from '@/lib/alerts';
import { useColors } from '@/hooks/useColors';
import { useQuit } from '@/hooks/useQuit';
import { Button, Card, Chip, ScreenHeader, T, Tap, errMsg, haptic, IconButton, useBottom } from '@/components/ui';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { DateTimeField } from '@/components/quit/DateTimeField';
import { AlcoholWarning, Counter, Field, Label, dateText, dayText, money, nextFormat, trackerFormat, useNow } from '@/components/quit/parts';
import { attemptStats, calendarDays, celebrationKey, milestones, parseQuitDate, quitDateFields, savings } from '@/lib/quit';
import { RECOVERY_TIMELINES } from '@/lib/quitContent';
import { formatReclaimedTime, quitTrackingLabel, quitTrackerTitle } from '@/lib/quitPresentation';
import { StepTimeline, type TimelineItem } from '@/components/quit/StepTimeline';
import { CelebrationPopup, type Celebration } from '@/components/quit/CelebrationPopup';


export default function Detail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useQuit(); const c = useColors();
  const t = q.trackers.find(x => x.id === id);
  if (!q.ready) return <View style={{ flex: 1, backgroundColor: c.background }}><ScreenHeader /></View>;
  if (!t) return <View style={{ flex: 1, backgroundColor: c.background }}><ScreenHeader /><T v="body" muted style={{ padding: 24 }}>This tracker could not be found.</T></View>;
  return <Body id={t.id} />;
}

function Body({ id }: { id: string }) {
  const c = useColors(); const bottom = useBottom(); const q = useQuit(); const now = useNow();
  const t = q.trackers.find(x => x.id === id)!;
  const fail = (e: unknown) => Alert.alert('Could not save', errMsg(e));
  const go = (p: string) => router.push(p as never);
  const attempts = q.attempts.filter(a => a.trackerId === id).sort((a, b) => b.startAt - a.startAt);
  const ms = milestones(t, now); const sv = savings(t, now); const st = attemptStats(t, attempts, now);
  const fmt = trackerFormat(t, q);
  const [showAll, setShowAll] = useState(false);
  const [showUpcoming, setShowUpcoming] = useState(false);
  const [reset, setReset] = useState(false); const f = quitDateFields(Date.now());
  const [rd, setRd] = useState(f.date); const [rtm, setRtm] = useState(f.time); const [note, setNote] = useState(''); const [trig, setTrig] = useState(''); const [rerr, setRerr] = useState('');

  // One celebration per milestone: the user picks any reached milestone; default is the latest unacknowledged.
  const keyOf = (mid: string) => celebrationKey(id, attempts, mid);
  const pending = ms.reached.filter(m => !q.celebrated.includes(keyOf(m.id)));
  const [sel, setSel] = useState<string | null>(null);
  const shown = (sel ? ms.reached.find(m => m.id === sel) : undefined) ?? (sel ? undefined : pending[pending.length - 1]) ?? null;
  const shownId = shown?.id ?? null;
  const shownDone = shown ? q.celebrated.includes(keyOf(shown.id)) : false;
  const [celebration, setCelebration] = useState<Celebration | null>(null);
  const [acknowledging, setAcknowledging] = useState(false);
  const ackInFlight = useRef(false);
  async function ack() {
    if (!shown || shownDone || ackInFlight.current) return;
    ackInFlight.current = true;
    setAcknowledging(true);
    const snapshot = { name: quitTrackerTitle(t), label: shown.label, at: shown.at };
    try {
      await q.celebrate(id, shown.id);
      haptic(q.settings.haptics, 'success');
      setSel(null);
      setCelebration(snapshot);
    } catch (e) { fail(e); }
    finally { ackInFlight.current = false; setAcknowledging(false); }
  }
  const pastMs = attempts.filter(a => a.endAt !== null).map(a => ({ a, list: milestones({ ...t, quitAt: a.startAt, customMilestones:a.customMilestones ?? t.customMilestones }, a.endAt as number).reached.reverse() })).filter(x => x.list.length);
  const [showPast, setShowPast] = useState(false);
  const openReset = () => { const n = quitDateFields(Date.now()); setRd(n.date); setRtm(n.time); setRerr(''); setReset(true); };

  function doReset() {
    let at: number;
    try { at = parseQuitDate(rd.trim(), rtm.trim()); } catch (e) { setRerr(errMsg(e)); return; }
    if (!Number.isFinite(at)) { setRerr('Use a date like 2025-06-01 and a 24-hour time like 21:30.'); return; }
    if (at > Date.now()) { setRerr('The date and time cannot be in the future.'); return; }
    if (at < t.quitAt) { setRerr('That is before this attempt began.'); return; }
    const went = `${calendarDays(t.quitAt,at).toLocaleString()} days`;
    const closed=attempts.map(a=>a.endAt===null?{...a,endAt:at}:a);
    const longest = `${Math.floor(attemptStats(t,closed,at).longestDays).toLocaleString()} days`;
    Alert.alert('Reset this counter?', `Your history stays. Restart from ${dateText(at)}?`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Reset', style: 'destructive', onPress: () => {
      q.resetTracker(id, at, note.trim(), trig).then(() => { setReset(false); setNote(''); setTrig(''); setRerr('');
        Alert.alert('Attempt updated', `Previous attempt: ${went}. Longest attempt: ${longest}. History retained.`); }).catch(fail);
    } }]);
  }
  const rec = RECOVERY_TIMELINES[t.type];
  const dateOf = (at: number) => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  const reachedShown = showAll ? ms.reached : ms.reached.slice(-3);
  const timeline: TimelineItem[] = [
    ...reachedShown.map((m): TimelineItem => { const done = q.celebrated.includes(keyOf(m.id)); return { key: m.id, title: m.label, state: 'done', meta: done ? `Reached ${dateOf(m.at)}` : 'Reached · Celebrate', metaColor: done ? undefined : t.color, onPress: () => setSel(m.id), testID: `milestone-${m.id}`, accessibilityLabel: `${m.label}, reached ${dateOf(m.at)}, ${done ? 'celebrated' : 'not yet celebrated'}. Tap to view` }; }),
    ...ms.all.filter(m => !m.reached).slice(0, showUpcoming ? undefined : 4).map((m, i): TimelineItem => ({ key: m.id, title: m.label, state: i === 0 ? 'current' : 'upcoming', meta: `${i === 0 ? 'Next · ' : ''}${dateOf(m.at)}`, metaColor: i === 0 ? t.color : undefined })),
  ];
  const stat = (label: string, v: string) => <View style={{ flex: 1 }}><T v="label" muted>{label}</T><T v="h2" numberOfLines={1} adjustsFontSizeToFit>{v}</T></View>;
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title={quitTrackerTitle(t)} right={<IconButton name="edit-2" onPress={() => go(`/quit/edit?id=${id}`)} testID="quit-edit" label="Edit" />} />
      <KeyboardAwareScrollViewCompat bottomOffset={30} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: bottom + 40, gap: 14 }}>
        <AlcoholWarning type={t.type} />
        <Card style={{ borderTopWidth: 5, borderTopColor: t.color, gap: 10 }}>
          <T v="label" color={t.color}>{`${t.icon}  ${quitTrackingLabel(t.type).toUpperCase()}`}</T>
          <T v="h3">Quit date {dateText(t.quitAt)}</T>
          <Counter tracker={t} now={now} format={fmt} hero onCycle={() => q.setFormat(id, nextFormat(fmt)).catch(fail)} />
          <View style={{ height: 8, borderRadius: 4, backgroundColor: c.muted, overflow: 'hidden' }}>
            <View style={{ height: 8, width: `${Math.round(Math.max(0, Math.min(1, ms.progress)) * 100)}%`, backgroundColor: t.color }} />
          </View>
          <T v="h3">Next: {ms.next.label} · {Math.round(ms.progress * 100)}%</T>
        </Card>
        {shown ? (
          <Card style={{ backgroundColor: t.color + '26', borderColor: t.color, gap: 10 }} testID="celebration">
            <T v="label" color={t.color}>{shownDone ? 'Milestone' : 'Milestone reached'}</T>
            <T v="h2">{shown.label}</T>
            <T v="small" muted>{new Date(shown.at).toLocaleDateString()}{!sel && pending.length > 1 ? ` · ${pending.length - 1} more uncelebrated in Milestones below` : ''}</T>
            {shownDone ? <Button label="Close" variant="soft" onPress={() => setSel(null)} testID="celebrate-close" /> : <Button label={acknowledging ? 'Saving…' : 'Celebrate'} disabled={acknowledging} icon="award" tint={t.color} onPress={() => void ack()} testID="celebrate-ack" />}
          </Card>
        ) : null}
        <Button label="Feeling an urge?" icon="life-buoy" variant="soft" testID="detail-sos" onPress={() => go(`/quit/sos?trackerId=${id}`)} />
        {t.spend > 0 || t.minutesPerDay > 0 ? (
          <Card style={{ gap: 14 }} testID="detail-metrics">
            <View style={{ flexDirection: 'row', gap: 12 }}>
              {t.spend > 0 ? stat('Money saved', money(sv.saved, q.settings.currency)) : null}
              {t.minutesPerDay > 0 ? stat('Time saved', formatReclaimedTime(sv.reclaimedHours)) : null}
            </View>
            {t.spend > 0 ? <View style={{ flexDirection: 'row', gap: 12 }}>{stat('Per month', money(sv.monthly, q.settings.currency))}{stat('Per year', money(sv.yearly, q.settings.currency))}</View> : null}
          </Card>
        ) : null}
        <Label style={{ marginTop: 10 }}>Milestones</Label>
        <Card style={{ gap: 8 }}>
          <T v="small" muted>{st.bestMilestone ? `Best ever: ${st.bestMilestone.label}` : 'Your first milestone is close.'}</T>
          <StepTimeline color={t.color} items={timeline} />
          {ms.all.filter(m => !m.reached).length > 4 ? <Chip label={showUpcoming ? 'Show fewer upcoming' : 'Show all upcoming milestones'} onPress={() => setShowUpcoming(!showUpcoming)} /> : null}
          {ms.reached.length > 3 ? <Chip label={showAll ? 'Show fewer reached' : `Show all ${ms.reached.length} reached`} onPress={() => setShowAll(!showAll)} /> : null}
          {pastMs.length ? <Chip label={showPast ? 'Hide earlier attempts' : 'Earlier attempts'} onPress={() => setShowPast(!showPast)} /> : null}
          {showPast ? pastMs.map(({ a, list }) => (
            <View key={a.id} style={{ gap: 4, marginTop: 6 }} testID={`past-milestones-${a.id}`}>
              <T v="label" muted>Attempt from {new Date(a.startAt).toLocaleDateString()}</T>
              {list.map(m => <View key={m.id} style={{ flexDirection: 'row' }}><T v="body" style={{ flex: 1 }}>{m.label}</T><T v="small" muted>{new Date(m.at).toLocaleDateString()}</T></View>)}
            </View>
          )) : null}
        </Card>
        <Label style={{ marginTop: 10 }}>History</Label>
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', gap: 12 }}>{stat('Longest', `${Math.floor(st.longestDays).toLocaleString()} days`)}{stat('Clean days', Math.floor(st.totalCleanDays).toLocaleString())}{stat('Attempts', String(st.attemptCount))}</View>
          {attempts.map(a => (
            <View key={a.id} style={{ borderLeftWidth: 3, borderLeftColor: a.endAt ? c.border : t.color, paddingLeft: 12 }}>
              <T v="h3">{calendarDays(a.startAt,a.endAt ?? now).toLocaleString()} days{a.endAt ? '' : ' · current'}</T>
              <T v="small" muted>{dateText(a.startAt)}{a.endAt ? ` to ${dateText(a.endAt)}` : ''}</T>
              {a.trigger || a.note ? <T v="small" muted>{[a.trigger, a.note].filter(Boolean).join(' · ')}</T> : null}
            </View>
          ))}
        </Card>
        {t.reasons || t.photos.length ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, marginBottom: 10 }}><Ionicons name="leaf" size={18} color={c.success} /><T v="label" muted>My reasons</T></View>
            <Card style={{ gap: 10 }}>
              {t.reasons ? <T v="body">{t.reasons}</T> : null}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{t.photos.map(u => <Image key={u} source={{ uri: u }} style={{ width: 96, height: 96, borderRadius: 14, backgroundColor: c.muted }} />)}</View>
            </Card>
          </>
        ) : null}
        {rec ? (
          <>
            <Label style={{ marginTop: 10 }}>Recovery timeline</Label>
            <Card style={{ gap: 12 }} testID="recovery">
              <T v="small" muted>Rough, general information about what some people notice as time passes. It is approximate, not a prediction, and not medical advice.</T>
              {t.type === 'alcohol' ? <T v="small" color={c.destructive}>Stopping heavy, long-term drinking suddenly can be medically risky. Please talk to a doctor first.</T> : null}
              <StepTimeline color={t.color} items={rec.map((r, i): TimelineItem => ({ key: String(i), title: r.when, body: r.text, state: 'upcoming' }))} />
            </Card>
          </>
        ) : null}
        <Label style={{ marginTop: 10 }}>Slipped?</Label>
        {!reset ? <Button label="Reset counter" icon="refresh-ccw" variant="soft" onPress={openReset} testID="reset-open" /> : (
          <Card style={{ gap: 10 }}>
            <T v="body" muted>A slip is information, not failure. Record when it happened and start again.</T>
            <DateTimeField mode="date" value={rd} onChange={setRd} maximumDate={quitDateFields(Date.now()).date} minimumDate={quitDateFields(t.quitAt).date} testID="reset-date" />
            <DateTimeField mode="time" value={rtm} onChange={setRtm} testID="reset-time" />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{q.triggers.map(h => <Chip key={h} label={h} selected={trig === h} onPress={() => setTrig(trig === h ? '' : h)} />)}</View>
            <Field value={note} onChangeText={setNote} multiline placeholder="A note (optional)" />
            {rerr ? <T v="small" color={c.destructive}>{rerr}</T> : null}
            <Button label="Reset and start again" variant="danger" onPress={doReset} testID="reset-confirm" />
            <Button label="Cancel" variant="ghost" onPress={() => { setReset(false); setRerr(''); }} />
          </Card>
        )}
        <Button label="Archive tracker" icon="archive" variant="ghost" testID="detail-archive" onPress={() => Alert.alert(`Archive ${t.name}?`, 'History is kept. Restore it any time from Archived trackers on the Quit page.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Archive', onPress: () => q.archiveTracker(id, true).then(() => router.back()).catch(fail) }])} />
      </KeyboardAwareScrollViewCompat>
      {celebration ? <CelebrationPopup celebration={celebration} onClose={() => setCelebration(null)} /> : null}
    </View>
  );
}
