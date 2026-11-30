import React from 'react';
import { Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { moodFor } from '@/components/journal/mood';

export function MoodFace({ mood, size = 24 }: { mood: number | 'mixed'; size?: number }) {
  const m = moodFor(mood);
  return <View accessible={false} style={{ width: size + 12, height: size + 12, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
    {mood === 'mixed' ? <Feather name="shuffle" size={size * 0.85} color={m.color} />
      : <Text accessible={false} allowFontScaling={false} style={{ fontSize: size, lineHeight: size + 10, textAlign: 'center', includeFontPadding: false }}>{m.emoji}</Text>}
  </View>;
}
