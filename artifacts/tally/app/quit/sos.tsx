import React, { useEffect, useRef, useState } from 'react';
import { Image, Linking, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { router, useLocalSearchParams } from 'expo-router';
import { Alert } from '@/lib/alerts';
import { useColors } from '@/hooks/useColors';
import { useQuit } from '@/hooks/useQuit';
import { Button, Card, Chip, ScreenHeader, T, errMsg, useBottom } from '@/components/ui';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { StepTimeline, type TimelineItem } from '@/components/quit/StepTimeline';
import { AlcoholWarning, TipRow, useNow } from '@/components/quit/parts';
import { breathingPhase, rankTips, rideRemaining } from '@/lib/quit';

const TOTAL = 10 * 60 * 1000;
const STEPS = [
  { t: 'Name it', x: 'Say it quietly: "This is craving." Not "I need this", just "this is craving".' },
  { t: 'Find it in the body', x: 'Where does it live? Chest, throat, hands, stomach? Notice its shape, heat or tightness.' },
  { t: 'Watch it rise and fall', x: 'Like a wave, it climbs, peaks and fades by itself. You do not have to feed it or fight it. Just watch.' },
  { t: 'Come back', x: 'When it shifts, take one slow breath. It may rise again, and that is fine. Each time you watch without acting, the pull loosens a little.' },
  { t: 'Check the other visitors', x: 'Buddhist teaching names five hindrances. The first is sensual desire: being drawn toward something pleasant. The others are ill will (anger), sloth and drowsiness, restlessness and worry, and doubt. Ask: is this craving, or is it anger, tiredness, anxiety or self-doubt wearing its coat?' },
];

export default function SOS() {
  const { trackerId } = useLocalSearchParams<{ trackerId?: string }>();
  const q = useQuit(); const c = useColors(); const bottom = useBottom();
  const now = useNow(250);
  const tr = q.trackers.find(t => !t.archived && t.id === (trackerId ?? q.sos?.trackerId)) ?? q.trackers.find(t => !t.archived);
  const [step, setStep] = useState(0);
  const started = useRef(false); 
  const startFn = useRef(q.startSOS); startFn.current = q.startSOS;
  const trId = tr?.id;
  useEffect(() => {
    if (!q.ready || !trId || started.current) return;
    started.current = true;
    if (q.sos?.trackerId !== trId) void startFn.current(trId).catch(e=>Alert.alert('Could not start',errMsg(e)));
  }, [q.ready, trId, q.sos?.trackerId]);

  const t0 = useRef(Date.now());
  const s = useSharedValue(0.55);
  useEffect(() => { s.value = withRepeat(withSequence(withTiming(1, { duration: 4000, easing: Easing.inOut(Easing.sin) }), withTiming(0.55, { duration: 6000, easing: Easing.inOut(Easing.sin) })), -1); }, [s]);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  const inhale = breathingPhase(t0.current,now)==='inhale';

  const fail = (e: unknown) => Alert.alert('Something went wrong', errMsg(e));
  const left = q.sos && q.sos.trackerId === trId ? rideRemaining(q.sos.startedAt,now) : TOTAL;
  const mm = Math.floor(left / 60000); const ss = Math.floor((left % 60000) / 1000);
  const recentUrge=q.urges.filter(u=>u.trackerId===trId && now-u.at<=900000).at(-1);
  const tips = tr ? rankTips(q.tips, q, tr, recentUrge?.triggers ?? [], now).slice(0, 3) : [];
  const contacts = (tr?.contacts ?? []).filter(x => x.phone.trim()).slice(0, 3);
  const open = (u: string) => Linking.openURL(u).catch(fail);
  const leave = () => { void q.stopSOS().then(()=>router.back()).catch(fail); };
  const steps: TimelineItem[] = [
    { key: 'env', number: 1, title: 'Change your surroundings', body: 'Put the habit out of reach, leave the room or step outside, and put something between you and it. Distance buys time.', children: <View style={{ gap: 8 }}>{tips.map(t => <TipRow key={t.id} tip={t} />)}</View> },
    { key: 'breathe', number: 2, title: 'Breathe slowly', body: 'Follow the circle. In for 4, out for 6.', children: (
      <View style={{ alignItems: 'center', gap: 8 }}>
        <View style={{ height: 170, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={[{ width: 150, height: 150, borderRadius: 75, backgroundColor: (tr?.color ?? c.primary) + '55', borderWidth: 3, borderColor: tr?.color ?? c.primary }, anim]} />
        </View>
        <T v="h3">{inhale ? 'Breathe in… 4' : 'Breathe out… 6'}</T>
      </View>) },
    { key: 'ride', number: 3, title: 'Ride it out for 10 minutes', body: left === 0 ? 'Ten minutes done. Check in with yourself.' : 'Cravings usually peak and fade. Wait, and do not act on it yet.', children: (
      <View style={{ gap: 4 }} testID="sos-timer">
        <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 48, lineHeight: 56, fontFamily: 'Inter_700Bold', color: c.foreground, fontVariant: ['tabular-nums'] }}>{String(mm).padStart(2, '0')}:{String(ss).padStart(2, '0')}</Text>
        <Button label="Restart 10 minutes" variant="ghost" onPress={() => tr && q.startSOS(tr.id, true).catch(fail)} testID="sos-restart" />
      </View>) },
    { key: 'observe', number: 4, title: 'Observe the craving', body: 'Go through these at your own pace.', children: (
      <View style={{ gap: 8 }}>
        <T v="label" color={c.primary}>{`Step ${step + 1} of ${STEPS.length}`}</T>
        <T v="h3">{STEPS[step].t}</T>
        <T v="body">{STEPS[step].x}</T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip label="Back" disabled={step === 0} onPress={() => setStep(step - 1)} />
          <Chip label={step === STEPS.length - 1 ? 'Start over' : 'Next'} selected onPress={() => setStep(step === STEPS.length - 1 ? 0 : step + 1)} />
        </View>
      </View>) },
    ...(tr && (tr.reasons || tr.photos.length) ? [{ key: 'reasons', number: 5, title: 'Read your reasons', children: (
      <View style={{ gap: 10 }}>
        {tr.reasons ? <T v="body">{tr.reasons}</T> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{tr.photos.map(u => <Image key={u} source={{ uri: u }} style={{ width: 96, height: 96, borderRadius: 14, backgroundColor: c.muted }} />)}</View>
      </View>) }] : []),
    { key: 'reach', number: 6, title: 'Reach out', children: contacts.length === 0 ? <T v="small" muted>Add up to 3 support contacts by editing your tracker. Tally never stores or suggests helpline numbers for you.</T> : (
      <View style={{ gap: 10 }}>{contacts.map((x, i) => (
        <View key={i} style={{ gap: 8 }}>
          <T v="body">{x.name || x.phone}</T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button label="Call" icon="phone" style={{ flex: 1 }} testID={`sos-call-${i}`} onPress={() => open(`tel:${x.phone.replace(/\s/g, '')}`)} />
            <Button label="Message" icon="message-circle" variant="soft" style={{ flex: 1 }} testID={`sos-sms-${i}`} onPress={() => open(`sms:${x.phone.replace(/\s/g, '')}`)} />
          </View>
        </View>))}
      </View>) },
  ];
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title="Feeling an urge?" left="close" />
      <KeyboardAwareScrollViewCompat contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: bottom + 40, gap: 14 }}>
        {tr ? <AlcoholWarning type={tr.type} /> : null}
        {!tr ? <Card><T v="body" muted>Add a quit tracker first, then this screen will use your reasons and contacts.</T></Card> : null}
        <StepTimeline color={tr?.color ?? c.primary} items={steps.map((step, i) => ({ ...step, number: i + 1 }))} />
        {tr ? <Button label="Record this urge (optional)" icon="edit-3" variant="soft" onPress={() => router.push(`/quit/urge?trackerId=${tr.id}` as never)} testID="sos-log" /> : null}
        <Button label="I'm okay now" variant="ghost" onPress={leave} testID="sos-end" />
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}
