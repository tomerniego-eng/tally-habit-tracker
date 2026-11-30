import React, { useState } from 'react';
import { View } from 'react-native';
import type { SocialFriend } from '@workspace/api-client-react';
import { Habit, HabitLog, Settings } from '@/lib/types';
import { SharePref } from '@/lib/socialPrefs';
import { useColors } from '@/hooks/useColors';
import { Button, Card, T, Tap } from '@/components/ui';
import { Feather } from '@expo/vector-icons';
import { SnapshotView, ago } from './Snapshot';
import { SharingEditor } from './SharingEditor';

type Cheer = 'cheer' | 'well-done' | 'keep-going';
const CHEERS: [Cheer, string][] = [['cheer', 'Cheer'], ['well-done', 'Well done'], ['keep-going', 'Keep going']];

export function FriendCard({ friend, pref, pushedAt, habits, logs, settings, today, busy, conflict, onSave, onStop, onCheer, onRemove, onBlock }: {
  friend: SocialFriend; pref: SharePref | undefined; pushedAt?: string; habits: Habit[]; logs: HabitLog[]; settings: Settings; today: string;
  busy: boolean; conflict: boolean; onSave: (p: SharePref) => void; onStop: () => void; onCheer: (k: Cheer) => void; onRemove: () => void; onBlock: () => void;
}) {
  const c = useColors();
  const [open, setOpen] = useState<'none' | 'share' | 'theirs'>('none');
  const sharingNow = !!friend.mySharing;
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
          <T v="h3" color={c.accentForeground} translate={false}>{friend.displayName.slice(0, 1).toUpperCase()}</T>
        </View>
        <View style={{ flex: 1 }}>
          <T v="h3" numberOfLines={1} translate={false}>{friend.displayName}</T>
          <T v="small" muted>{sharingNow ? `You share ${friend.mySharing!.mode === 'habits' ? 'summary and habits' : 'a summary'}` : 'You share nothing'}</T>
        </View>
      </View>
      {friend.sharing ? (
        <Tap onPress={() => setOpen(o => (o === 'theirs' ? 'none' : 'theirs'))} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Feather name={open === 'theirs' ? 'chevron-down' : 'chevron-right'} size={16} color={c.mutedForeground} />
          <T v="small" style={{ flex: 1 }}>Their snapshot, last synced {ago(friend.syncedAt)}</T>
        </Tap>
      ) : <T v="small" muted>{friend.displayName} has not shared anything with you.</T>}
      {open === 'theirs' && friend.sharing ? <><SnapshotView sharing={friend.sharing} /><T v="small" muted>A snapshot from their last sync, not live.</T></> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {CHEERS.map(([k, l]) => <Button key={k} label={l} variant="soft" disabled={busy} onPress={() => onCheer(k)} style={{ flexGrow: 1 }} />)}
      </View>
      <Button label={open === 'share' ? 'Close sharing' : 'Choose what to share'} icon="sliders" variant="ghost" onPress={() => setOpen(o => (o === 'share' ? 'none' : 'share'))} testID={`share-open-${friend.id}`} />
      {sharingNow && pushedAt ? <T v="small" muted>Your last update to them: {ago(pushedAt)}</T> : null}
      {open === 'share' ? <SharingEditor friend={friend} pref={pref} habits={habits} logs={logs} settings={settings} today={today} busy={busy} conflict={conflict} onSave={onSave} onStop={onStop} /> : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button label="Remove" variant="ghost" onPress={onRemove} style={{ flex: 1 }} />
        <Button label="Block" variant="ghost" onPress={onBlock} style={{ flex: 1 }} />
      </View>
    </Card>
  );
}
