import React, { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { Chip, T, Tap, useBottom } from '@/components/ui';

export function JournalViewNav<K extends string>({ options, value, onChange }: { options: { k: K; label: string; icon: keyof typeof Feather.glyphMap }[]; value: K; onChange: (k: K) => void }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', padding: 4, borderRadius: 18, backgroundColor: c.secondary }}>
      {options.map(o => {
        const on = o.k === value;
        return (
          <View key={o.k} style={{ flex: 1, minWidth: 0 }}><Tap onPress={() => onChange(o.k)} testID={`journal-view-${o.k}`} accessibilityRole="button" accessibilityState={{ selected: on }}
            style={{ width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44, borderRadius: 14, backgroundColor: on ? c.card : 'transparent' }}>
            <Feather name={o.icon} size={15} color={on ? c.primary : c.mutedForeground} />
            <T v="small" color={on ? c.foreground : c.mutedForeground} numberOfLines={1}>{o.label}</T>
          </Tap></View>
        );
      })}
    </View>
  );
}

type Group = { title: string; items: { id: string; label: string }[]; value: string; onChange: (v: string) => void; prefix: string };

export function JournalFilters({ saved, onSaved, groups, count, onClear }: { saved: boolean; onSaved: () => void; groups: Group[]; count: number; onClear: () => void }) {
  const c = useColors();
  const bottom = useBottom();
  const [open, setOpen] = useState(false);
  const active = groups.filter(g => g.value);
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Tap onPress={onSaved} testID="journal-filter-bookmarks" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, backgroundColor: saved ? c.primary : c.secondary }}>
          <Feather name="bookmark" size={14} color={saved ? c.primaryForeground : c.mutedForeground} />
          <T v="small" color={saved ? c.primaryForeground : c.secondaryForeground}>Saved</T>
        </Tap>
        <View style={{ flex: 1, minWidth: 0 }}><Tap onPress={() => setOpen(true)} testID="journal-filter-open" style={{ width: '100%', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, backgroundColor: active.length ? c.primary + '22' : c.secondary }}>
          <Feather name="sliders" size={14} color={c.secondaryForeground} />
          <T v="small" color={c.secondaryForeground} style={{ flex: 1 }} numberOfLines={1}>{active.length ? active.map(g => g.items.find(i => i.id === g.value)?.label).join(', ') : 'Filter by source or tag'}</T>
          <Feather name="chevron-down" size={14} color={c.mutedForeground} />
        </Tap></View>
        {count ? <Tap onPress={onClear} testID="journal-filter-clear" accessibilityLabel="Clear filters" style={{ width: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: c.secondary }}><Feather name="x" size={16} color={c.mutedForeground} /></Tap> : null}
      </View>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Tap onPress={() => setOpen(false)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#0008' }} />
          <View style={{ maxHeight: '75%', backgroundColor: c.background, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingTop: 18 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 22 }}>
              <T v="h2" style={{ flex: 1 }}>Filter journal</T>
              <Tap onPress={() => setOpen(false)} testID="journal-filter-done" style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: c.primary }}><T v="small" color={c.primaryForeground}>Done</T></Tap>
            </View>
            <ScrollView contentContainerStyle={{ padding: 22, paddingBottom: bottom + 24, gap: 8 }}>
              {groups.map(g => g.items.length ? (
                <View key={g.title} style={{ gap: 8, marginBottom: 10 }}>
                  <T v="label" muted>{g.title}</T>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {g.items.map(i => <View key={i.id} testID={`${g.prefix}-${i.id}`}><Chip label={i.label} selected={g.value === i.id} onPress={() => g.onChange(g.value === i.id ? '' : i.id)} /></View>)}
                  </View>
                </View>
              ) : null)}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}
