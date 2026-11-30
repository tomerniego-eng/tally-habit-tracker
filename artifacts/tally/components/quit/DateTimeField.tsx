import React, { useState } from 'react';
import { Keyboard, Modal, Platform, StyleSheet, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { Button, Card, T, Tap } from '@/components/ui';
import { dateKey, parseDate } from '@/lib/calculations';
import colors from '@/constants/colors';

export interface DateTimeFieldProps {
  mode: 'date' | 'time'; value: string; onChange: (value: string) => void;
  minimumDate?: string; maximumDate?: string; testID?: string; accessibilityLabel?: string;
}
export function DateTimeField({ mode, value, onChange, minimumDate, maximumDate, testID, accessibilityLabel }: DateTimeFieldProps) {
  const c = useColors();
  const initial = () => mode === 'date' ? parseDate(value) : value ? new Date(2000, 0, 1, ...value.split(':').map(Number) as [number, number]) : new Date();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(initial);
  const apply = (date: Date) => onChange(mode === 'date' ? dateKey(date) : `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`);
  const picker = <DateTimePicker value={draft} mode={mode} is24Hour locale="en_GB"
    themeVariant={c.background === colors.dark.background ? 'dark' : 'light'} textColor={c.foreground}
    style={{ alignSelf: 'center', width: '100%', maxWidth: 320 }}
    display={mode === 'time' ? 'spinner' : Platform.OS === 'ios' ? 'inline' : 'default'}
    minimumDate={mode === 'date' && minimumDate ? parseDate(minimumDate) : undefined}
    maximumDate={mode === 'date' && maximumDate ? parseDate(maximumDate) : undefined}
    onChange={(event, date) => {
      if (Platform.OS === 'android') { setOpen(false); if (event.type !== 'dismissed' && date) apply(date); }
      else if (date) setDraft(date);
    }} />;
  return <>
    <Tap testID={testID} accessibilityRole="button" accessibilityLabel={`${accessibilityLabel ?? `Choose ${mode}`}: ${value}`}
      onPress={() => { Keyboard.dismiss(); setDraft(initial()); setOpen(true); }}
      style={[styles.field, { backgroundColor: c.card, borderColor: c.border }]}>
      <Feather name={mode === 'date' ? 'calendar' : 'clock'} size={18} color={c.primary} />
      <T v="body" numberOfLines={1} style={{ flex: 1 }}>{mode === 'date' ? parseDate(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : value || 'Choose time'}</T>
    </Tap>
    {open && Platform.OS === 'android' ? picker : null}
    {Platform.OS !== 'android' ? <Modal transparent visible={open} animationType="fade" onRequestClose={() => setOpen(false)}>
      <View style={styles.screen}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: c.background, opacity: .96 }]} />
        <Card style={styles.card} accessibilityViewIsModal>
          <T v="h2">{mode === 'date' ? 'Choose date' : 'Choose time'}</T>
          {open ? picker : null}
          <Button label={mode === 'date' ? 'Use this date' : 'Use this time'} onPress={() => { apply(draft); setOpen(false); }} testID={`${testID}-confirm`} />
          <Button label="Cancel" variant="ghost" onPress={() => setOpen(false)} />
        </Card>
      </View>
    </Modal> : null}
  </>;
}
const styles = StyleSheet.create({
  field: { minHeight: 50, borderRadius: 16, borderWidth: 1, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  screen: { flex: 1, padding: 18, alignItems: 'center', justifyContent: 'center' },
  card: { width: '100%', maxWidth: 420, gap: 12 },
});
