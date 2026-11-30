import React, { useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { Button, Card, T, Tap } from '@/components/ui';
import type { DateTimeFieldProps } from './DateTimeField';
import colors from '@/constants/colors';
export function DateTimeField({ mode, value, onChange, minimumDate, maximumDate, testID, accessibilityLabel }: DateTimeFieldProps) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('00:00');
  const [hour, minute] = draft.split(':');
  if (mode === 'time') return <>
    <Tap testID={testID} accessibilityRole="button" accessibilityLabel={`${accessibilityLabel ?? 'Choose time'}: ${value}`}
      onPress={() => { setDraft(/^([01]\d|2[0-3]):([0-5]\d)$/.test(value) ? value : '00:00'); setOpen(true); }}
      style={{ minHeight: 50, borderRadius: 16, borderWidth: 1, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.card, borderColor: c.border }}>
      <Feather name="clock" size={18} color={c.primary} />
      <T v="body" style={{ flex: 1 }}>{value || 'Choose time'}</T>
    </Tap>
    <Modal transparent visible={open} animationType="fade" onRequestClose={() => setOpen(false)}>
      <View style={{ flex: 1, padding: 18, alignItems: 'center', justifyContent: 'center' }}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: c.background, opacity: .96 }]} />
        <Card style={{ width: '100%', maxWidth: 420, gap: 12 }} accessibilityViewIsModal>
          <T v="h2">Choose time</T>
          <T v="h2" style={{ textAlign: 'center', fontVariant: ['tabular-nums'] }}>{draft}</T>
          <View style={{ flexDirection: 'row', gap: 14 }}>
            {(['hour', 'minute'] as const).map(part => (
              <View key={part} style={{ flex: 1, gap: 6 }}>
                <T v="label" muted>{part === 'hour' ? 'Hours' : 'Minutes'}</T>
                <select size={5} aria-label={part === 'hour' ? 'Hours' : 'Minutes'} data-testid={`${testID}-${part}`}
                  value={part === 'hour' ? hour : minute}
                  onChange={e => setDraft(part === 'hour' ? `${e.target.value}:${minute}` : `${hour}:${e.target.value}`)}
                  style={{ width: '100%', height: 180, boxSizing: 'border-box', border: `1px solid ${c.border}`, borderRadius: 12,
                    background: c.card, color: c.foreground, fontFamily: 'Inter_500Medium', fontSize: 22,
                    colorScheme: c.background === colors.dark.background ? 'dark' : 'light' }}>
                  {Array.from({ length: part === 'hour' ? 24 : 60 }, (_, n) => String(n).padStart(2, '0')).map(n => (
                    <option key={n} value={n} style={{ padding: '6px 12px' }}>{n}</option>
                  ))}
                </select>
              </View>
            ))}
          </View>
          <Button label="Use this time" testID={`${testID}-confirm`} onPress={() => { onChange(draft); setOpen(false); }} />
          <Button label="Cancel" variant="ghost" onPress={() => setOpen(false)} />
        </Card>
      </View>
    </Modal>
  </>;
  return <input type={mode} value={value} min={mode === 'date' ? minimumDate : undefined} max={mode === 'date' ? maximumDate : undefined}
    aria-label={accessibilityLabel ?? `Choose ${mode}`} data-testid={testID}
    onChange={event => onChange(event.target.value)}
    style={{ width: '100%', minWidth: 0, boxSizing: 'border-box', minHeight: 50, padding: '10px 12px', borderRadius: 16,
      border: `1px solid ${c.border}`, background: c.card, color: c.foreground, fontFamily: 'Inter_500Medium', fontSize: 16,
      colorScheme: c.background === colors.dark.background ? 'dark' : 'light' }} />;
}
