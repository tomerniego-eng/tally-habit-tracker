import { useColorScheme } from 'react-native';
import colors from '@/constants/colors';
import { DEFAULT_SETTINGS } from '@/lib/types';
import { useHabitSettings } from '@/contexts/HabitContext';

export function useColors() {
  const scheme = useColorScheme();
  const settings = useHabitSettings();
  const isDark = settings.appearance === 'dark' || (settings.appearance === 'system' && scheme === 'dark');
  const palette = isDark ? colors.dark : colors.light;
  const accent = settings.accentColor === DEFAULT_SETTINGS.accentColor ? palette.primary : settings.accentColor;
  const rgb = [1, 3, 5].map(i => parseInt(accent.slice(i, i + 2), 16) / 255);
  const light = rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114 > 0.6;
  return { ...palette, primary: accent, tint: accent,
    primaryForeground: light ? colors.light.foreground : colors.light.card, radius: colors.radius, isDark };
}
