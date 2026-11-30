import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useHabits } from '@/contexts/HabitContext';
import { useColors } from '@/hooks/useColors';
import { Button, Chip, T, errMsg, useBottom, useTop } from '@/components/ui';
import { HABIT_TEMPLATES, makeTemplateInput } from '@/lib/templates';
import { Notice } from '@/components/phase5/Rows';

const STARTERS = ['Drink water', 'Go for a walk', 'Read', 'Meditate', 'Take vitamins', 'Stretch', 'Plan your day', 'Wind down', 'Track spending', 'Floss'];

export function Onboarding({ onDone }: { onDone: () => void }) {
  const c = useColors();
  const top = useTop(); const bottom = useBottom();
  const { habits, today, completeOnboarding } = useHabits();
  const existing = useMemo(() => new Set(habits.map(h => h.name.trim().toLowerCase())), [habits]);
  const options = HABIT_TEMPLATES.filter(t => STARTERS.includes(t.name));
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toggle = (n: string) => setPicked(p => (p.includes(n) ? p.filter(x => x !== n) : [...p, n]));
  async function finish(quit: boolean) {
    setBusy(true); setError(null);
    try {
      const inputs = HABIT_TEMPLATES.filter(t => picked.includes(t.name) && !existing.has(t.name.toLowerCase())).map(t => makeTemplateInput(t, today));
      await completeOnboarding(inputs);
      onDone();
      if (quit) router.push('/quit/edit' as never);
    } catch (e) { setError(errMsg(e)); setBusy(false); }
  }
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScrollView contentContainerStyle={{ paddingTop: top + 28, paddingHorizontal: 24, paddingBottom: bottom + 30, gap: 16, flexGrow: 1 }}>
        <T v="label" muted>Step {step + 1} of 2</T>
        {step === 0 ? <>
          <T v="title">Start with a few habits</T>
          <T v="body" muted>Tally records what you log, exactly as you log it. Everything is stored privately on this device. Choosing is optional and you can edit or remove any habit later.</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {options.map(t => {
              const has = existing.has(t.name.toLowerCase());
              return <Chip key={t.name} label={has ? `${t.name} (already added)` : `${t.name}, ${t.target} ${t.target === 1 && t.unit === 'times' ? 'time' : t.unit}`} selected={picked.includes(t.name)} disabled={has} onPress={() => toggle(t.name)} color={t.color} />;
            })}
          </View>
          <View style={{ flex: 1 }} />
          <Button label={picked.length ? `Continue with ${picked.length}` : 'Continue without starters'} onPress={() => setStep(1)} testID="onboarding-next" />
          <Button label="Skip setup" variant="ghost" onPress={() => void finish(false)} disabled={busy} />
          {error ? <Notice tone="error">{error}</Notice> : null}
        </> : <>
          <T v="title">Track something you quit?</T>
          <T v="body" muted>A quit tracker counts the time since your last occurrence, and optional money or amounts avoided. It is optional, and the numbers are only what you enter.</T>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <View style={{ flex: 1 }} />
          <Button label={busy ? 'Saving' : 'Set up a quit tracker'} icon="clock" onPress={() => void finish(true)} disabled={busy} />
          <Button label="Not now" variant="soft" onPress={() => void finish(false)} disabled={busy} testID="onboarding-done" />
          <Button label="Back" variant="ghost" onPress={() => setStep(0)} disabled={busy} />
        </>}
      </ScrollView>
    </View>
  );
}
