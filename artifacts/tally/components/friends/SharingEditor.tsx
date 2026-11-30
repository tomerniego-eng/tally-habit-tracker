import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import type { SocialFriend } from '@workspace/api-client-react';
import { Habit, HabitLog, Settings } from '@/lib/types';
import { buildSocialSharing } from '@/lib/social';
import { SharePref } from '@/lib/socialPrefs';
import { useColors } from '@/hooks/useColors';
import { Button, Chip, T, Tap } from '@/components/ui';
import { Feather } from '@expo/vector-icons';
import { SnapshotView } from './Snapshot';

export const sharable = (habits: Habit[]) => habits.filter(h => !h.archived && (h.type === 'build' || h.type === 'limit'));

export function SharingEditor({ friend, pref, habits, logs, settings, today, busy, conflict, onSave, onStop }: {
  friend: SocialFriend; pref: SharePref | undefined; habits: Habit[]; logs: HabitLog[]; settings: Settings; today: string;
  busy: boolean; conflict: boolean; onSave: (p: SharePref) => void; onStop: () => void;
}) {
  const c = useColors();
  const list = useMemo(() => sharable(habits), [habits]);
  const [mode, setMode] = useState<'summary' | 'habits'>(pref && pref.mode === 'habits' ? 'habits' : 'summary');
  const [ids, setIds] = useState<string[]>(pref?.ids.filter(id => list.some(h => h.id === id)) ?? []);
  const toggle = (id: string) => setIds(v => (v.includes(id) ? v.filter(x => x !== id) : [...v, id]));
  const preview = useMemo(() => ids.length ? buildSocialSharing(mode, ids, list, logs, settings, today) : null, [mode, ids, list, logs, settings, today]);
  const remote = !!friend.mySharing;
  return (
    <View style={{ gap: 12 }}>
      {conflict ? <View style={{ padding: 12, borderRadius: 14, backgroundColor: c.destructive + '1A' }}>
        <T v="small" color={c.destructive}>Your sharing for {friend.displayName} changed elsewhere. The latest version is loaded, and nothing was overwritten. Review and press the button again to apply.</T></View> : null}
      {remote && !pref ? <T v="small" muted>{friend.displayName} can still see an older snapshot, but this device has no saved choices for them. Stop sharing, or choose again below. Nothing is shared automatically after a reinstall.</T> : null}
      <T v="label" muted>What {friend.displayName} sees</T>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label="Summary only" selected={mode === 'summary'} onPress={() => setMode('summary')} />
        <Chip label="Summary and habits" selected={mode === 'habits'} onPress={() => setMode('habits')} />
      </View>
      <T v="small" muted>{mode === 'summary'
        ? 'Only two numbers: your current and best daily streak across the habits you pick, plus how many daily habits that is. No names. This is not one combined perfect-day streak, and it is not a competition.'
        : 'The same summary, plus the name, icon, colour, progress and streak of each habit you pick. Never notes, reasons, logs or photos.'}</T>
      <T v="label" muted>Habits to include</T>
      {list.length === 0 ? <T v="small" muted>Active build and limit habits can be shared. You have none yet. Measures, quit trackers and Journal are never shared.</T> : list.map(h => {
        const on = ids.includes(h.id);
        return (
          <Tap key={h.id} onPress={() => toggle(h.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={h.name}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 14, backgroundColor: on ? c.accent : c.secondary }}>
            <Feather name={on ? 'check-square' : 'square'} size={20} color={on ? c.primary : c.mutedForeground} />
            <View style={{ flex: 1 }}><T v="body" numberOfLines={1} translate={false}>{h.icon} {h.name}</T>
              <T v="small" muted>{h.type === 'limit' ? 'Limit' : 'Build'}, {h.period}</T></View>
          </Tap>
        );
      })}
      {preview ? <><T v="label" muted>Preview of what is sent</T><SnapshotView sharing={preview} /></> : null}
      <Button label={pref && pref.mode !== 'off' ? 'Save and update now' : 'Start sharing'} icon="share" disabled={busy || ids.length === 0}
        onPress={() => onSave({ mode, ids, connectionId: friend.connectionId })} testID={`share-save-${friend.id}`} />
      {remote || (pref && pref.mode !== 'off') ? <Button label="Stop sharing" variant="danger" icon="eye-off" disabled={busy} onPress={onStop} testID={`share-stop-${friend.id}`} /> : null}
    </View>
  );
}
