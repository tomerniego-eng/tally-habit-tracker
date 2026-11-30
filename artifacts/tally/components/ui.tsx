import React, { useEffect } from 'react';
import { t, translateChildren } from '@/lib/i18n';
import { formatNumber } from '@/lib/formatting';
import { Platform, Pressable, PressableProps, StyleProp, StyleSheet, Text, TextProps, TextStyle, View, ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useColors } from '@/hooks/useColors';

export function useTop() { const i = useSafeAreaInsets(); return Platform.OS === 'web' ? 67 : i.top; }
export function useBottom() { const i = useSafeAreaInsets(); return Platform.OS === 'web' ? 34 : i.bottom; }

export function haptic(enabled: boolean, kind: 'tap' | 'select' | 'success' | 'warn' = 'tap') {
  if (!enabled) return;
  try {
    if (kind === 'tap') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    else if (kind === 'select') void Haptics.selectionAsync();
    else if (kind === 'success') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  } catch {}
}

const V = {
  title: { fontSize: 32, fontFamily: 'Inter_700Bold', letterSpacing: -0.8 },
  h2: { fontSize: 20, fontFamily: 'Inter_700Bold', letterSpacing: -0.3 },
  h3: { fontSize: 16, fontFamily: 'Inter_600SemiBold' },
  body: { fontSize: 15, fontFamily: 'Inter_400Regular', lineHeight: 22 },
  small: { fontSize: 13, fontFamily: 'Inter_500Medium' },
  label: { fontSize: 11.5, fontFamily: 'Inter_600SemiBold', letterSpacing: 0.9, textTransform: 'uppercase' },
} as const;

export function T({ v = 'body', muted, color, style, translate = true, ...p }: TextProps & { v?: keyof typeof V; muted?: boolean; color?: string; translate?: boolean }) {
  const c = useColors();
  return <Text {...p} style={[V[v] as TextStyle, { color: color ?? (muted ? c.mutedForeground : c.foreground) }, style]}>{translate ? translateChildren(p.children) : p.children}</Text>;
}

export function Tap({ style, children, onPressIn, onPressOut, ...p }: PressableProps & { style?: StyleProp<ViewStyle> }) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <Pressable {...p}
      onPressIn={(e) => { s.value = withTiming(0.97, { duration: 70 }); onPressIn?.(e); }}
      onPressOut={(e) => { s.value = withTiming(1, { duration: 140 }); onPressOut?.(e); }}>
      {(st) => <Animated.View style={[a, style]}>{typeof children === 'function' ? children(st) : children}</Animated.View>}
    </Pressable>
  );
}

const AC = Animated.createAnimatedComponent(Circle);
export function Ring({ size, stroke, progress, color, track, children }: { size: number; stroke: number; progress: number; color: string; track: string; children?: React.ReactNode }) {
  const p = useSharedValue(0);
  const r = (size - stroke) / 2; const c = 2 * Math.PI * r;
  useEffect(() => { p.value = withTiming(Math.max(0, Math.min(1, progress)), { duration: 650, easing: Easing.out(Easing.cubic) }); }, [progress, p]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: c * (1 - p.value) }));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <AC cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c} animatedProps={props} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </Svg>
      {children}
    </View>
  );
}

export function Button({ label, icon, onPress, variant = 'primary', disabled, tint, style, testID }: { label: string; icon?: keyof typeof Feather.glyphMap; onPress: () => void; variant?: 'primary' | 'soft' | 'danger' | 'ghost'; disabled?: boolean; tint?: string; style?: StyleProp<ViewStyle>; testID?: string }) {
  const c = useColors();
  const bg = variant === 'primary' ? tint ?? c.primary : variant === 'danger' ? c.destructive + '1F' : variant === 'soft' ? c.secondary : 'transparent';
  const fg = variant === 'primary' ? c.primaryForeground : variant === 'danger' ? c.destructive : c.foreground;
  return (
    <Tap onPress={onPress} disabled={disabled} testID={testID} accessibilityRole="button" accessibilityLabel={t(label)} accessibilityState={{ disabled: !!disabled }}
      style={[{ backgroundColor: bg, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: disabled ? 0.45 : 1 }, style]}>
      {icon ? <Feather name={icon} size={17} color={fg} /> : null}
      <Text style={{ color: fg, fontFamily: 'Inter_600SemiBold', fontSize: 15, flexShrink: 1, textAlign: 'center' }}>{t(label)}</Text>
    </Tap>
  );
}

export function Chip({ label, selected, onPress, color, icon, disabled, testID }: { label: string; selected?: boolean; onPress: () => void; color?: string; icon?: keyof typeof Feather.glyphMap; disabled?: boolean; testID?: string }) {
  const c = useColors();
  const on = color ?? c.primary;
  return (
    <Tap onPress={onPress} disabled={disabled} testID={testID} accessibilityRole="button" accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: selected ? on : c.secondary, opacity: disabled ? 0.4 : 1 }}>
      {icon ? <Feather name={icon} size={14} color={selected ? c.primaryForeground : c.mutedForeground} /> : null}
      <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 13.5, color: selected ? c.primaryForeground : c.secondaryForeground }}>{t(label)}</Text>
    </Tap>
  );
}

export function Card({ style, ...p }: React.ComponentProps<typeof View>) {
  const c = useColors();
  return <View {...p} style={[{ backgroundColor: c.card, borderRadius: c.radius, padding: 18, borderWidth: StyleSheet.hairlineWidth, borderColor: c.border }, style]} />;
}

export function IconButton({ name, onPress, color, size = 22, testID, label }: { name: keyof typeof Feather.glyphMap; onPress: () => void; color?: string; size?: number; testID?: string; label?: string }) {
  const c = useColors();
  return (
    <Tap onPress={onPress} hitSlop={10} testID={testID} accessibilityRole="button" accessibilityLabel={t(label ?? name.replace(/-/g, ' '))} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <Feather name={name} size={size} color={color ?? c.foreground} />
    </Tap>
  );
}

export function ScreenHeader({ title, left = 'back', right }: { title?: string; left?: 'back' | 'close' | 'none'; right?: React.ReactNode }) {
  const top = useTop();
  return (
    <View style={{ paddingTop: top + (Platform.OS === 'web' ? 0 : 6), paddingHorizontal: 12, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', minHeight: 56 + top }}>
      <View style={{ width: 44 }}>
        {left !== 'none' ? <IconButton name={left === 'close' ? 'x' : 'chevron-left'} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} testID="header-back" label="Close" /> : null}
      </View>
      <View style={{ flex: 1, alignItems: 'center' }}>{title ? <T v="h3" numberOfLines={1}>{title}</T> : null}</View>
      <View style={{ width: 44, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}

export function Skeleton({ h = 84, style }: { h?: number; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  const o = useSharedValue(0.5);
  useEffect(() => { o.value = withTiming(1, { duration: 900 }); const t = setInterval(() => { o.value = withTiming(o.value > 0.75 ? 0.5 : 1, { duration: 900 }); }, 900); return () => clearInterval(t); }, [o]);
  const a = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[{ height: h, borderRadius: c.radius, backgroundColor: c.muted }, a, style]} />;
}

export function fmt(n: number): string {
  return formatNumber(n);
}
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const DAY_NAMES = DAYS;
export function prettyDate(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12);
  return `${DAYS[dt.getDay()]} ${d} ${MONTHS[m - 1]}${y !== new Date().getFullYear() ? ' ' + y : ''}`;
}
export function timeLabel(mins: number): string {
  const h = Math.floor(mins / 60) % 24; const m = mins % 60;
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}
export function errMsg(e: unknown): string { return e instanceof Error ? e.message : 'Something went wrong. Please try again.'; }
