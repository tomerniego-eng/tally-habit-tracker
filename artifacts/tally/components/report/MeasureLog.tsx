import React, { useState } from 'react';
import { TextInput, View } from 'react-native';
import { Habit } from '@/lib/types';
import { useHabits } from '@/contexts/HabitContext';
import { useColors } from '@/hooks/useColors';
import { Button, T, fmt } from '@/components/ui';
import { dayReading } from '@/components/report/shared';

export function MeasureLog({ habit, date, busy, onSave }: { habit: Habit; date: string; busy: boolean; onSave: (value: number, note: string) => void }) {
  const c = useColors();
  const { logs } = useHabits();
  const current = dayReading(logs, habit.id, date);
  const [value, setValue] = useState(current === null ? '' : String(current));
  const [note, setNote] = useState('');
  const raw = value.trim().replace(',', '.');
  const n = raw === '' || raw === '-' ? NaN : Number(raw);
  const valid = Number.isFinite(n);
  const box = { borderRadius: 16, backgroundColor: c.card, borderWidth: 1, borderColor: c.border, color: c.foreground } as const;
  return (
    <View>
      <T v="label" muted style={{ marginTop: 22, marginBottom: 8 }}>Reading ({habit.unit})</T>
      <TextInput value={value} onChangeText={setValue} keyboardType="numbers-and-punctuation" placeholder="e.g. 72.4" placeholderTextColor={c.mutedForeground} selectTextOnFocus testID="measure-value"
        style={[box, { height: 52, textAlign: 'center', fontSize: 22, fontFamily: 'Inter_600SemiBold' }]} />
      <T v="small" muted style={{ marginTop: 8 }}>
        {current === null ? 'Zero and negative readings are valid.' : `This day's reading is ${fmt(current)} ${habit.unit}. Saving a new one replaces it on charts; the earlier reading stays in history.`}
      </T>
      <T v="label" muted style={{ marginTop: 18, marginBottom: 8 }}>Note (optional)</T>
      <TextInput value={note} onChangeText={setNote} multiline placeholder="Context for this reading" placeholderTextColor={c.mutedForeground} testID="measure-note"
        style={[box, { minHeight: 64, padding: 14, fontSize: 15, fontFamily: 'Inter_400Regular', textAlignVertical: 'top' }]} />
      <Button label="Save reading" icon="check" tint={habit.color} style={{ marginTop: 12 }} disabled={busy || !valid} testID="measure-save" onPress={() => onSave(n, note.trim())} />
    </View>
  );
}
