import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useHabits } from '@/contexts/HabitContext';
import { timerElapsed } from '@/lib/phase2';
import { useColors } from '@/hooks/useColors';
import { T, Tap } from '@/components/ui';

export function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const mm = String(m).padStart(2, '0'), ss = String(r).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function ActiveTimerBanner() {
  const c = useColors();
  const { timer, habits } = useHabits();
  const [now, setNow] = useState(Date.now());
  const running = timer?.state === 'running';
  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(i);
  }, [running]);
  if (!timer) return null;
  const habit = habits.find(h => h.id === timer.habitId);
  const elapsed = timerElapsed(timer, timer.state === 'running' ? now : Date.now());
  const shown = timer.mode === 'countdown' ? timer.durationMs - elapsed : elapsed;
  const label = timer.state === 'review' ? 'Ready to save' : timer.state === 'paused' ? 'Paused' : timer.mode === 'countdown' && shown <= 0 ? 'Time is up' : 'Timer running';
  return (
    <Tap onPress={() => router.push('/timer' as never)} testID="resume-timer" accessibilityLabel="Open active timer"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 22, backgroundColor: c.primary, marginBottom: 8 }}>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF28', alignItems: 'center', justifyContent: 'center' }}>
        <Feather name="clock" size={19} color={c.primaryForeground} />
      </View>
      <View style={{ flex: 1 }}>
        <T v="h3" color={c.primaryForeground} numberOfLines={1}>{habit ? `${habit.icon} ${habit.name}` : 'Timer'}</T>
        <T v="small" color={c.primaryForeground} style={{ opacity: 0.85 }}>{label}</T>
      </View>
      <T v="h2" color={c.primaryForeground} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}
        style={{ flexShrink: 1, maxWidth: '45%', lineHeight: 28, fontVariant: ['tabular-nums'] }}>{clock(shown)}</T>
      <Feather name="chevron-right" size={18} color={c.primaryForeground} />
    </Tap>
  );
}
