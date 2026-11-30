import React from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useHabits } from '@/contexts/HabitContext';
import { useColors } from '@/hooks/useColors';
import { Button, Card, ScreenHeader, T, errMsg, useBottom } from '@/components/ui';

export default function Archived() {
  const c = useColors();
  const bottom = useBottom();
  const { habits, archiveHabit, deleteHabit } = useHabits();
  const list = habits.filter(h => h.archived);
  const fail = (e: unknown) => Alert.alert('Could not save', errMsg(e));
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title="Archived habits" />
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: bottom + 40 }}>
        {list.length === 0 ? (
          <View style={{ alignItems: 'center', gap: 10, marginTop: 60 }}>
            <Feather name="archive" size={34} color={c.mutedForeground} />
            <T v="body" muted style={{ textAlign: 'center' }}>Nothing archived. Archived habits rest here until you restore them.</T>
          </View>
        ) : list.map(h => (
          <Card key={h.id} style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: h.color + '2A', alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 22 }}>{h.icon}</Text></View>
              <T v="h3" style={{ flex: 1 }}>{h.name}</T>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button label="Restore" icon="rotate-ccw" variant="soft" style={{ flex: 1 }} onPress={() => archiveHabit(h.id, false).catch(fail)} />
              <Button label="Delete" icon="trash-2" variant="danger" style={{ flex: 1 }}
                onPress={() => Alert.alert('Delete permanently?', `${h.name} and its history will be removed.`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => deleteHabit(h.id).catch(fail) }])} />
            </View>
          </Card>
        ))}
      </ScrollView>
    </View>
  );
}
