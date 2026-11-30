import React, { useMemo, useState } from 'react';
import { FlatList, Modal, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Habit } from '@/lib/types';
import { useColors } from '@/hooks/useColors';
import { T, Tap, useBottom, useTop } from '@/components/ui';

type Row = { id: string; habit: Habit | null };

export function ReportPicker({ habits, quitCount = 0, value, onChange }: { habits: Habit[]; quitCount?: number; value: string; onChange: (id: string) => void }) {
  const c = useColors();
  const top = useTop();
  const bottom = useBottom();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const current = value === 'all' ? null : habits.find(h => h.id === value) ?? null;
  const rows = useMemo<Row[]>(() => {
    const s = q.trim().toLowerCase();
    const out: Row[] = [];
    if (!s || 'overview'.includes(s) || 'all habits'.includes(s)) out.push({ id: 'all', habit: null });
    habits.forEach(h => { if (!s || h.name.toLowerCase().includes(s) || (h.archived && 'archived'.includes(s))) out.push({ id: h.id, habit: h }); });
    return out;
  }, [habits, q]);
  const close = () => { setOpen(false); setQ(''); };
  const kind = (h: Habit) => (h.type === 'measure' ? 'Measure' : h.type === 'limit' ? 'Limit' : 'Goal');

  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'stretch', gap: 6 }}>
      <View style={{ minWidth: 0 }}><Tap onPress={() => setOpen(true)} testID="report-picker-open" accessibilityRole="button" accessibilityLabel={`Choose report. Showing ${current ? current.name : 'Overview'}`}
        style={{ width: '100%', minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16, backgroundColor: c.card, borderWidth: 1, borderColor: c.border }}>
        {current ? <Text style={{ fontSize: 18 }}>{current.icon}</Text> : <Feather name="grid" size={18} color={c.secondaryForeground} />}
        <View style={{ flex: 1 }}>
          <T v="label" muted numberOfLines={1} style={{ fontSize: 10.5 }}>Report · {quitCount ? `${habits.length + quitCount} tracked` : `${habits.length} ${habits.length === 1 ? 'habit' : 'habits'}`}</T>
          <T v="body" numberOfLines={1}>{current ? `${current.name}${current.archived ? ' (Archived)' : ''}` : 'Overview'}</T>
        </View>
        <Feather name="chevron-down" size={18} color={c.mutedForeground} />
      </Tap></View>
      </View>
      <Modal visible={open} animationType="slide" onRequestClose={close}>
        <View style={{ flex: 1, backgroundColor: c.background, paddingTop: top + 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, gap: 8 }}>
            <T v="h2" style={{ flex: 1 }}>Choose a report</T>
            <Tap onPress={close} testID="report-picker-close" accessibilityRole="button" accessibilityLabel="Close report picker" style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: c.secondary }}>
              <T v="small" color={c.secondaryForeground}>Close</T>
            </Tap>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, margin: 20, marginBottom: 8, paddingHorizontal: 12, borderRadius: 14, backgroundColor: c.secondary }}>
            <Feather name="search" size={16} color={c.mutedForeground} />
            <TextInput value={q} onChangeText={setQ} placeholder="Search reports" placeholderTextColor={c.mutedForeground} testID="report-picker-search" autoCorrect={false} autoCapitalize="none" returnKeyType="search" accessibilityLabel="Search habits"
              style={{ flex: 1, paddingVertical: 12, color: c.foreground, fontSize: 15 }} />
            {q ? <Tap onPress={() => setQ('')} testID="report-picker-clear" accessibilityRole="button" accessibilityLabel="Clear search" style={{ padding: 6 }}><Feather name="x-circle" size={18} color={c.mutedForeground} /></Tap> : null}
          </View>
          <FlatList data={rows} keyExtractor={r => r.id} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: bottom + 24, gap: 6 }}
            ListEmptyComponent={<View style={{ alignItems: 'center', padding: 32, gap: 6 }} testID="report-picker-empty"><Feather name="search" size={22} color={c.mutedForeground} /><T v="small" muted style={{ textAlign: 'center' }}>No habits match “{q.trim()}”.</T></View>}
            renderItem={({ item }) => {
              const on = item.id === value || (item.id === 'all' && !current);
              const h = item.habit;
              return (
                <Tap onPress={() => { onChange(item.id); close(); }} testID={item.id === 'all' ? 'report-select-all' : `report-select-${item.id}`} accessibilityRole="button" accessibilityState={{ selected: on }}
                  accessibilityLabel={h ? `${h.name}${h.archived ? ', archived' : ''}${on ? ', selected' : ''}` : `Overview, all habits${on ? ', selected' : ''}`}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, backgroundColor: on ? c.primary + '22' : c.card, borderWidth: 1, borderColor: on ? c.primary : c.border }}>
                  <View style={{ width: 34, alignItems: 'center' }}>{h ? <Text style={{ fontSize: 22 }}>{h.icon}</Text> : <Feather name="grid" size={20} color={c.foreground} />}</View>
                  <View style={{ flex: 1 }}>
                    <T v="body">{h ? h.name : 'Overview'}</T>
                    <T v="small" muted style={{ fontSize: 12 }}>{h ? `${kind(h)}${h.archived ? ' · Archived' : ''}` : quitCount ? 'Goal habits and daily quit check-ins' : 'All goal habits together'}</T>
                  </View>
                  {on ? <Feather name="check" size={18} color={c.primary} /> : null}
                </Tap>
              );
            }} />
        </View>
      </Modal>
    </>
  );
}
