import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { HABIT_COLORS } from '@/constants/colors';
import { useColors } from '@/hooks/useColors';
import { T } from '@/components/ui';

function Piece({ i }: { i: number }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withTiming(1, { duration: 1500 + (i % 5) * 80, easing: Easing.out(Easing.quad) }); }, [p, i]);
  const ang = (i / 22) * Math.PI * 2; const dist = 110 + (i % 4) * 45;
  const st = useAnimatedStyle(() => ({
    opacity: 1 - p.value * p.value,
    transform: [{ translateX: Math.cos(ang) * dist * p.value }, { translateY: Math.sin(ang) * dist * p.value + 160 * p.value * p.value }, { rotate: `${p.value * 360}deg` }],
  }));
  const round = i % 2 === 0;
  return <Animated.View style={[{ position: 'absolute', width: round ? 10 : 7, height: round ? 10 : 16, borderRadius: round ? 5 : 3, backgroundColor: HABIT_COLORS[i % HABIT_COLORS.length] }, st]} />;
}

export function Celebration({ onDone }: { onDone: () => void }) {
  const c = useColors();
  const s = useSharedValue(0);
  useEffect(() => {
    s.value = withTiming(1, { duration: 380, easing: Easing.out(Easing.back(1.8)) });
    s.value = withDelay(2100, withTiming(0, { duration: 300 }));
    const t = setTimeout(onDone, 2450);
    return () => clearTimeout(t);
  }, [s, onDone]);
  const card = useAnimatedStyle(() => ({ opacity: Math.min(1, s.value * 1.5), transform: [{ scale: 0.7 + 0.3 * s.value }] }));
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
      {Array.from({ length: 22 }, (_, i) => <Piece key={i} i={i} />)}
      <Animated.View style={[{ backgroundColor: c.card, borderRadius: 28, paddingVertical: 20, paddingHorizontal: 28, alignItems: 'center', gap: 6, borderWidth: 1, borderColor: c.border, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 24, shadowOffset: { width: 0, height: 10 } }, card]}>
        <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Feather name="check" size={28} color={c.primaryForeground} />
        </View>
        <T v="h2">Day complete</T>
        <T v="small" muted>Every habit for today is done.</T>
      </Animated.View>
    </View>
  );
}
