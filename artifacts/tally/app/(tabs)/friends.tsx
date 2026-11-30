import React from 'react';
import { ScrollView, View } from 'react-native';
import { useAuth } from '@clerk/expo';
import { accountsConfigured } from '@/components/friends/SocialRuntime';
import { useColors } from '@/hooks/useColors';
import { Card, ScreenHeader, T } from '@/components/ui';
import { AuthPanel } from '@/components/friends/AuthPanel';
import { FriendsHome } from '@/components/friends/FriendsHome';

function Gate() {
  const { isLoaded, isSignedIn } = useAuth();
  if (!isLoaded) return <Card style={{ gap: 8 }}><T v="h3">Connecting to Friends</T><T v="small" muted>Your private tracking is still available while accounts connect.</T></Card>;
  return isSignedIn ? <FriendsHome /> : <AuthPanel />;
}

export default function FriendsScreen() {
  const c = useColors();
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <ScreenHeader title="Friends" left="none" />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 110 }} keyboardShouldPersistTaps="handled">
        {accountsConfigured ? <Gate /> : (
          <Card style={{ gap: 8 }}><T v="h3">Friends is not available here</T><T v="small" muted>Accounts are not configured in this build. Everything else in Tally works as usual.</T></Card>
        )}
      </ScrollView>
    </View>
  );
}
