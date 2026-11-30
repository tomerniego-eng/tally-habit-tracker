import React, { useState } from 'react';
import { View } from 'react-native';
import { Alert } from '@/lib/alerts';
import { useColors } from '@/hooks/useColors';
import { useQuit } from '@/hooks/useQuit';
import { Button, Card, Chip, ScreenHeader, T, errMsg, useBottom } from '@/components/ui';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { Label } from '@/components/quit/parts';
import { QUIT_TYPES, QuitType } from '@/lib/quitTypes';


export default function Library() {
  const c = useColors(); const q = useQuit(); const bottom = useBottom();
  const [typeF, setTypeF] = useState<QuitType | 'all'>('all');
  const [view, setView] = useState<'all' | 'favourites' | 'hidden'>('all');
  const [more, setMore] = useState(20);
  const fail = (e: unknown) => Alert.alert('Could not save', errMsg(e));

  const list = q.tips.filter(t => {
    const p = q.tipPreferences[t.id] ?? {};
    if (view === 'hidden' ? !p.hidden : p.hidden) return false;
    if (view === 'favourites' && !p.pinned) return false;
    return typeF === 'all' || t.types.includes(typeF);
  });

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title="Tips" />
      <KeyboardAwareScrollViewCompat bottomOffset={30} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: bottom + 40, gap: 10 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(['all', 'favourites', 'hidden'] as const).map(v => <Chip key={v} label={v[0].toUpperCase() + v.slice(1)} selected={view === v} onPress={() => { setView(v); setMore(20); }} />)}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Chip label="Every type" selected={typeF === 'all'} onPress={() => setTypeF('all')} />
          {QUIT_TYPES.map(t => <Chip key={t} label={t.replace('-', ' ')} selected={typeF === t} onPress={() => { setTypeF(t); setMore(20); }} />)}
        </View>
        <Label style={{ marginTop: 8 }}>{`${list.length} tips`}</Label>
        {list.length === 0 ? <Card><T v="small" muted>{view === 'all' ? 'Nothing here.' : `No ${view} tips.`}</T></Card> : null}
        {list.slice(0, more).map(item => {
          const on = !!q.tipPreferences[item.id]?.pinned;
          const hid = !!q.tipPreferences[item.id]?.hidden;
          return (
            <Card key={item.id} style={{ gap: 8 }} testID={`tip-${item.id}`}>
              <T v="body">{item.text}</T>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Chip label="Pin" icon="star" selected={on} onPress={() => q.setTip(item.id, { ...q.tipPreferences[item.id], pinned: !on }).catch(fail)} />
                <Chip label={hid ? 'Unhide' : 'Hide'} icon="eye-off" selected={hid} onPress={() => q.setTip(item.id, { ...q.tipPreferences[item.id], hidden: !hid }).catch(fail)} />
              </View>
            </Card>
          );
        })}
        {list.length > more ? <Button label="Show more" variant="soft" onPress={() => setMore(more + 25)} /> : null}
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}
