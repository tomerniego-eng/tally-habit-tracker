import React, { useEffect, useRef, useState } from 'react';
import { Share, TextInput, View } from 'react-native';
import { useAuth } from '@clerk/expo';
import type { SocialAction, SocialFriend } from '@workspace/api-client-react';
import { useHabits } from '@/contexts/HabitContext';
import { Alert } from '@/lib/alerts';
import { useColors } from '@/hooks/useColors';
import { Button, Card, Skeleton, T, errMsg } from '@/components/ui';
import { ConflictError, StaleError } from './useFriendsData';
import { Runtime, useSocial } from './SocialRuntime';
import { FriendCard } from './FriendCard';
import { ago } from './Snapshot';
import { SharePref } from '@/lib/socialPrefs';

const CHEER_TEXT = { cheer: 'cheered you on', 'well-done': 'said well done', 'keep-going': 'says keep going' } as const;

function Input({ value, onChangeText, placeholder, label, ...p }: React.ComponentProps<typeof TextInput> & { label: string }) {
  const c = useColors();
  return <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} accessibilityLabel={label} placeholderTextColor={c.mutedForeground}
    style={{ height: 46, borderRadius: 14, paddingHorizontal: 14, backgroundColor: c.secondary, color: c.foreground, fontSize: 16 }} {...p} />;
}

export function FriendsHome() {
  const runtime = useSocial();
  if (!runtime) return <View style={{ gap: 12 }}><Skeleton h={120} /><Skeleton h={90} /></View>;
  return <Inner data={runtime.data} sync={runtime.sync} />;
}

function Inner({ data, sync }: Runtime) {
  const c = useColors();
  const { signOut } = useAuth();
  const { habits, logs, settings, today } = useHabits();
  const { state, act } = data;
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const nameDraft = useRef({ userId: data.userId, dirty: false });
  const [code, setCode] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const savedName = state?.profile.displayName;
  useEffect(() => {
    if (nameDraft.current.userId !== data.userId) {
      nameDraft.current = { userId: data.userId, dirty: false };
    }
    // An intentionally emptied field is an edit, not a missing initial value.
    // Background refreshes must not replace an unsaved name.
    if (savedName !== undefined && !nameDraft.current.dirty) setName(savedName);
  }, [data.userId, savedName]);

  const run = async (job: () => Promise<unknown>, ok?: string) => {
    setBusy(true); setNote(null);
    try { await job(); if (ok) setNote(ok); } catch (e) {
      if (e instanceof StaleError) return;
      if (e instanceof ConflictError) Alert.alert('Sharing changed elsewhere', e.message); else Alert.alert('Could not complete that', errMsg(e));
    } finally { setBusy(false); }
  };
  const social = (a: SocialAction, ok?: string) => run(() => act(a), ok);
  const leave = (f: SocialFriend, action: 'remove' | 'block' | 'decline') => {
    data.revoke(f.id);
    return run(async () => { await act({ action, friendId: f.id }); await sync.forget(f.id); });
  };
  const confirm = (title: string, message: string, label: string, go: () => void) =>
    Alert.alert(title, message, [{ text: 'Cancel', style: 'cancel' }, { text: label, style: 'destructive', onPress: go }]);

  const doSignOut = () => confirm('Sign out?', 'Friends stops syncing on this phone. Your habits and entries are not touched.', 'Sign out', () => {
    data.revokeAll(); data.wipe(); void signOut();
  });
  const deleteAccount = () => confirm('Delete your Friends account?', 'This removes your profile, friendships, shared snapshots and sign-in from the server. Habits and entries on this phone are never deleted.', 'Delete account', () => run(async () => {
    data.revokeAll();
    await act({ action: 'delete-account' });
    if (data.userId) await sync.writePrefs({});
    data.wipe(); await signOut();
  }));

  if (data.loading) return <View style={{ gap: 12 }}><Skeleton h={120} /><Skeleton h={90} /><Skeleton h={90} /></View>;
  if (!state) return (
    <Card style={{ gap: 12 }}>
      <T v="h3" color={c.destructive}>{data.unauthorized ? 'Your session expired' : 'Friends could not load'}</T>
      <T v="body" muted>{data.error ?? 'Check your connection. Your tracking is unaffected.'}</T>
      <Button label="Try again" icon="refresh-cw" onPress={() => void run(data.refresh)} />
      <Button label="Sign out" variant="ghost" onPress={() => void signOut()} />
    </Card>
  );

  const incoming = state.friends.filter(f => f.status === 'pending' && f.incoming);
  const outgoing = state.friends.filter(f => f.status === 'pending' && !f.incoming);
  const accepted = state.friends.filter(f => f.status === 'accepted');
  const defaultName = state.profile.displayName === 'Friend';
  return (
    <View style={{ gap: 18 }}>
      <Card style={{ gap: 10 }}>
        <T v="label" muted>Your friend code</T>
        <T v="title" style={{ letterSpacing: 2 }} selectable translate={false}>{state.profile.friendCode}</T>
        <Button label="Share code" icon="share-2" variant="soft" onPress={() => void Share.share({ message: `Add me on Tally with friend code ${state.profile.friendCode}` })} />
        <T v="label" muted style={{ marginTop: 6 }}>Display name</T>
        {defaultName ? <T v="small" muted>Friends see you as “Friend”. Choose a name you want them to see, not your email.</T> : null}
        <Input label="Display name" value={name} onChangeText={value => {
          nameDraft.current.dirty = true; setName(value);
        }} editable={!busy} maxLength={40} placeholder="Name your friends will see" />
        <Button label="Save name" disabled={busy || !name.trim() || name.trim() === state.profile.displayName} onPress={() => void run(async () => {
          const value = name.trim();
          await act({ action: 'profile', displayName: value });
          nameDraft.current.dirty = false;
          setName(value);
        }, 'Name saved.')} />
      </Card>
      <Card style={{ gap: 10 }}>
        <T v="h3">Add a friend</T>
        <Input label="Friend code" value={code} onChangeText={t => setCode(t.toUpperCase())} autoCapitalize="characters" autoCorrect={false} placeholder="Their friend code" />
        <Button label="Send invitation" icon="user-plus" disabled={busy || code.trim().length < 3} onPress={() => void social({ action: 'invite', code: code.trim() }, 'Invitation sent.').then(() => setCode(''))} />
      </Card>
      {note ? <T v="small" color={c.primary}>{note}</T> : null}
      {sync.syncError ? <T v="small" color={c.destructive}>{sync.syncError}</T> : null}

      {incoming.length ? <View style={{ gap: 10 }}><T v="label" muted>Invitations for you</T>
        {incoming.map(f => <Card key={f.id} style={{ gap: 10 }}><T v="h3" translate={false}>{f.displayName}</T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button label="Accept" icon="check" disabled={busy} onPress={() => void social({ action: 'accept', friendId: f.id })} style={{ flex: 1 }} />
            <Button label="Decline" variant="soft" disabled={busy} onPress={() => void leave(f, 'decline')} style={{ flex: 1 }} />
          </View></Card>)}</View> : null}
      {outgoing.length ? <View style={{ gap: 10 }}><T v="label" muted>Waiting for a reply</T>
        {outgoing.map(f => <Card key={f.id} style={{ gap: 10 }}><T v="h3" translate={false}>{f.displayName}</T>
          <Button label="Cancel invitation" variant="soft" disabled={busy} onPress={() => void leave(f, 'remove')} /></Card>)}</View> : null}

      <View style={{ gap: 10 }}>
        <T v="label" muted>Friends</T>
        {accepted.length === 0 ? <Card style={{ gap: 6 }}><T v="h3">No friends yet</T><T v="small" muted>Share your code, or enter a friend’s. Nothing is shared until you choose it, one friend at a time.</T></Card> : null}
        {accepted.map(f => (
          <FriendCard key={f.id + f.connectionId} friend={f} pref={sync.prefFor(f.id, f.connectionId)} pushedAt={sync.pushed[f.id]} habits={habits} logs={logs} settings={settings} today={today}
            busy={busy} conflict={data.conflicts.includes(f.id)}
            onSave={(p: SharePref) => { data.clearConflict(f.id); void run(async () => { await sync.writePrefs({ ...(sync.prefs ?? {}), [f.id]: p }); await sync.push(f.id, f.connectionId, p); }, 'Sharing updated.'); }}
            onStop={() => void run(() => sync.stop(f.id, f.connectionId), 'Sharing stopped.')}
            onCheer={k => void social({ action: 'cheer', friendId: f.id, cheer: k }, 'Sent.')}
            onRemove={() => confirm(`Remove ${f.displayName}?`, 'You both stop seeing each other’s snapshots. Re-adding later starts with sharing off.', 'Remove', () => void leave(f, 'remove'))}
            onBlock={() => confirm(`Block ${f.displayName}?`, 'They are removed and cannot invite you again until you unblock them.', 'Block', () => void leave(f, 'block'))} />
        ))}
      </View>

      <View style={{ gap: 10 }}>
        <T v="label" muted>Received</T>
        {state.cheers.length === 0 ? <T v="small" muted>Encouragement from friends will appear here.</T> : state.cheers.slice(0, 20).map(ch => (
          <View key={ch.id} style={{ flexDirection: 'row', gap: 8 }}><T v="small" style={{ flex: 1 }} translate={false}>{ch.displayName} {CHEER_TEXT[ch.kind]}</T><T v="small" muted>{ago(ch.createdAt)}</T></View>))}
      </View>

      {state.blockedIds.length ? <View style={{ gap: 10 }}><T v="label" muted>Blocked</T>
        {state.blockedIds.map(id => <Card key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><T v="small" muted style={{ flex: 1 }}>Blocked person</T>
          <Button label="Unblock" variant="soft" disabled={busy} onPress={() => void social({ action: 'unblock', friendId: id })} /></Card>)}</View> : null}

      <Card style={{ gap: 10 }}>
        <Button label="Refresh now" icon="refresh-cw" variant="soft" disabled={busy || data.fetching} onPress={() => void run(data.refresh)} />
        <T v="small" muted>While this screen is open, Tally refreshes the snapshots you chose when your habits change or the app returns to the foreground. Friends’ snapshots update only when they sync.</T>
        <Button label="Sign out" icon="log-out" variant="ghost" onPress={doSignOut} />
        <Button label="Delete Friends account" icon="trash" variant="danger" disabled={busy} onPress={deleteAccount} />
      </Card>
    </View>
  );
}
