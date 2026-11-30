import React from 'react';
import { Platform, StyleSheet, useColorScheme, View } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { Feather } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { isLiquidGlassAvailable } from 'expo-glass-effect';
import { Tabs } from 'expo-router';
import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { SymbolView } from 'expo-symbols';

const TABS = [
  { name: 'index', title: 'Today', sf: 'sun.max', f: 'sun' },
  { name: 'quit', title: 'Quit', sf: 'wind', f: 'wind' },
  { name: 'report', title: 'Report', sf: 'chart.bar', f: 'bar-chart-2' },
  { name: 'journal', title: 'Journal', sf: 'book', f: 'book-open' },
  { name: 'friends', title: 'Friends', sf: 'person.2', f: 'users' },
  { name: 'settings', title: 'Settings', sf: 'gearshape', f: 'settings' },
] as const;

function NativeTabLayout() {
  return (
    <NativeTabs>
      {TABS.map(t => (
        <NativeTabs.Trigger key={t.name} name={t.name}>
          <NativeTabs.Trigger.Icon sf={{ default: t.sf, selected: t.name === 'quit' ? 'wind' : `${t.sf}.fill` } as never} />
          <NativeTabs.Trigger.Label>{t.title}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}

function ClassicTabLayout() {
  const colors = useColors();
  const isDark = useColorScheme() === 'dark';
  const isIOS = Platform.OS === 'ios';
  const isWeb = Platform.OS === 'web';
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedForeground,
        tabBarLabelStyle: { fontSize: 11 },
        headerShown: false,
        tabBarStyle: {
          position: 'absolute',
          backgroundColor: isIOS ? 'transparent' : colors.background,
          borderTopWidth: isWeb ? 1 : 0,
          borderTopColor: colors.border,
          elevation: 0,
          ...(isWeb ? { height: 84 } : {}),
        },
        tabBarBackground: () =>
          isIOS ? <BlurView intensity={100} tint={isDark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
            : isWeb ? <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]} /> : null,
      }}
    >
      {TABS.map(t => (
        <Tabs.Screen key={t.name} name={t.name} options={{
          title: t.title,
          tabBarIcon: ({ color }) => isIOS ? <SymbolView name={t.sf as never} tintColor={color} size={24} /> : <Feather name={t.f} size={22} color={color} />,
        }} />
      ))}
    </Tabs>
  );
}

export default function TabLayout() {
  // Native iOS tab bars put the sixth destination behind "More". Keep
  // Friends and Settings directly visible when there are six destinations.
  if (TABS.length <= 5 && isLiquidGlassAvailable()) return <NativeTabLayout />;
  return <ClassicTabLayout />;
}
