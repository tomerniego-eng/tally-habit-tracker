import React from 'react';
import { View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { T, Tap } from '@/components/ui';

// Outer View carries layout; Tap styles only its inner animated view.
export function NavRow({ icon, title, detail, onPress, testID }: { icon: keyof typeof Feather.glyphMap; title: string; detail?: string; onPress: () => void; testID?: string }) {
  const c = useColors();
  return (
    <View style={{ alignSelf: 'stretch' }}>
      <Tap onPress={onPress} testID={testID} accessibilityRole="button" accessibilityLabel={title}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
        <Feather name={icon} size={19} color={c.foreground} />
        <View style={{ flex: 1 }}><T v="h3">{title}</T>{detail ? <T v="small" muted>{detail}</T> : null}</View>
        <Feather name="chevron-right" size={18} color={c.mutedForeground} />
      </Tap>
    </View>
  );
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'error' | 'ok'; children: React.ReactNode }) {
  const c = useColors();
  const col = tone === 'error' ? c.destructive : tone === 'ok' ? c.success : c.primary;
  return (
    <View accessibilityLiveRegion="polite" style={{ borderRadius: 14, padding: 12, backgroundColor: col + '1A', flexDirection: 'row', gap: 10 }}>
      <Feather name={tone === 'error' ? 'alert-circle' : tone === 'ok' ? 'check-circle' : 'info'} size={17} color={col} style={{ marginTop: 2 }} />
      <T v="small" style={{ flex: 1, flexShrink: 1 }} color={c.foreground}>{children}</T>
    </View>
  );
}
