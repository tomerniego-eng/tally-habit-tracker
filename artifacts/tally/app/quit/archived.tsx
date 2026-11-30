import React from 'react';
import { View } from 'react-native';
import { Alert } from '@/lib/alerts';
import { useColors } from '@/hooks/useColors';
import { useQuit } from '@/hooks/useQuit';
import { Button, Card, ScreenHeader, T, errMsg } from '@/components/ui';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { TrackerMenu } from '@/components/quit/TrackerMenu';
import { quitTrackerTitle } from '@/lib/quitPresentation';
import { dateText } from '@/components/quit/parts';

export default function ArchivedQuit() {
  const c = useColors(); const q = useQuit();
  const list = q.trackers.filter(t => t.archived);
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title="Archived trackers" />
      <KeyboardAwareScrollViewCompat contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 60 }}>
        {list.length === 0 ? <Card style={{ alignItems: 'center', gap: 6 }}><T v="h3">Nothing archived</T><T v="small" muted>Archived trackers keep their full history and can be restored here.</T></Card> : null}
        {list.map(t => (
          <Card key={t.id} style={{ gap: 10 }} testID={`archived-${t.id}`}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}><T v="h2" numberOfLines={2} style={{ flex: 1, fontFamily: 'Outfit_500Medium', letterSpacing: 0 }}>{t.icon} {quitTrackerTitle(t)}</T><TrackerMenu tracker={t} /></View>
            <T v="small" muted>Quit {dateText(t.quitAt)}</T>
            <Button label="Restore" icon="rotate-ccw" variant="soft" testID={`restore-${t.id}`} onPress={() => q.archiveTracker(t.id, false).catch((e: unknown) => Alert.alert('Could not restore', errMsg(e)))} />
          </Card>
        ))}
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}
