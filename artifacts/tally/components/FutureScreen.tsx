import React from 'react';
import { View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { Card, T, useTop } from '@/components/ui';

export function FutureScreen({ icon, title, phase, text, children }: { icon: keyof typeof Feather.glyphMap; title: string; phase: string; text: string; children?: React.ReactNode }) {
  const c = useColors();
  const top = useTop();
  return (
    <View style={{ flex: 1, backgroundColor: c.background, paddingTop: top + 16, paddingHorizontal: 20 }}>
      <T v="title">{title}</T>
      <Card style={{ marginTop: 24, alignItems: 'center', paddingVertical: 36, gap: 12, backgroundColor: c.accent, borderColor: 'transparent' }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' }}>
          <Feather name={icon} size={28} color={c.accentForeground} />
        </View>
        <T v="label" color={c.accentForeground}>{phase}</T>
        <T v="body" color={c.accentForeground} style={{ textAlign: 'center', maxWidth: 280 }}>{text}</T>
      </Card>
      {children}
    </View>
  );
}
