import React, { useMemo, useState } from 'react';
import { FlatList, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { CATEGORIES, HABIT_TEMPLATES } from '@/lib/templates';
import { useColors } from '@/hooks/useColors';
import { Chip, ScreenHeader, T, Tap, fmt } from '@/components/ui';

export default function Templates() {
  const c = useColors();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string | null>(null);
  const list = useMemo(() => HABIT_TEMPLATES.filter(t => (!cat || t.category === cat) && t.name.toLowerCase().includes(q.trim().toLowerCase())), [q, cat]);
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title="Templates" left="close" />
      <View style={{ paddingHorizontal: 20, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, borderRadius: 16, paddingHorizontal: 14, backgroundColor: c.card, borderWidth: 1, borderColor: c.border }}>
          <Feather name="search" size={18} color={c.mutedForeground} />
          <TextInput value={q} onChangeText={setQ} placeholder={`Search ${HABIT_TEMPLATES.length} templates`} placeholderTextColor={c.mutedForeground} testID="template-search"
            style={{ flex: 1, fontSize: 16, fontFamily: 'Inter_400Regular', color: c.foreground }} />
        </View>
        <FlatList horizontal data={[null, ...CATEGORIES]} keyExtractor={x => x ?? 'all'} showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}
          renderItem={({ item }) => <Chip label={item ?? 'All'} selected={cat === item} onPress={() => setCat(item)} />} />
      </View>
      <FlatList data={list} keyExtractor={t => t.name} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 10, paddingBottom: 60 }}
        ListEmptyComponent={<T v="body" muted style={{ textAlign: 'center', marginTop: 40 }}>No templates match. Try another word, or create your own.</T>}
        renderItem={({ item: t }) => (
          <Tap onPress={() => router.replace({ pathname: '/habit/edit', params: { template: t.name } } as never)} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 22, backgroundColor: c.card, borderWidth: 1, borderColor: c.border }}>
            <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: t.color + '2A', alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 23 }}>{t.icon}</Text></View>
            <View style={{ flex: 1 }}>
              <T v="h3">{t.name}</T>
              <T v="small" muted>{t.category} · {t.type === 'limit' ? 'max ' : ''}{fmt(t.target)} {t.unit} {t.period}</T>
            </View>
            <Feather name="chevron-right" size={18} color={c.mutedForeground} />
          </Tap>
        )} />
    </View>
  );
}
