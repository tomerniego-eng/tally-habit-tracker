import React, { useEffect, useState } from 'react';
import { Platform, Pressable, TextInput, View } from 'react-native';
import { useSignIn, useSignUp, useSSO } from '@clerk/expo';
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { Button, Card, T, Tap } from '@/components/ui';

WebBrowser.maybeCompleteAuthSession();
type Mode = 'in' | 'up';
const noop = async () => {};

function Field({ label, error, ...p }: React.ComponentProps<typeof TextInput> & { label: string; error?: string }) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      <T v="label" muted>{label}</T>
      <TextInput placeholderTextColor={c.mutedForeground} autoCapitalize="none" autoCorrect={false} accessibilityLabel={label}
        style={{ height: 48, borderRadius: 14, paddingHorizontal: 14, backgroundColor: c.secondary, color: c.foreground, fontSize: 16, borderWidth: error ? 1 : 0, borderColor: c.destructive }} {...p} />
      {error ? <T v="small" color={c.destructive}>{error}</T> : null}
    </View>
  );
}

export function AuthPanel() {
  const c = useColors();
  const { signIn, errors: inErrors, fetchStatus: inFetch } = useSignIn();
  const { signUp, errors: upErrors, fetchStatus: upFetch } = useSignUp();
  const { startSSOFlow } = useSSO();
  const [mode, setMode] = useState<Mode>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    void WebBrowser.warmUpAsync();
    return () => { void WebBrowser.coolDownAsync(); };
  }, []);

  const working = busy || inFetch === 'fetching' || upFetch === 'fetching';
  const needsSignUpCode = signUp.status === 'missing_requirements' && signUp.unverifiedFields.includes('email_address');
  const needsSignInCode = signIn.status === 'needs_client_trust';
  const wrap = async (job: () => Promise<void>) => {
    setBusy(true); setMessage(null);
    try { await job(); } catch (e) { setMessage(e instanceof Error ? e.message : 'That did not work. Please try again.'); } finally { setBusy(false); }
  };

  const submit = () => wrap(async () => {
    if (mode === 'in') {
      const { error } = await signIn.password({ identifier: email.trim(), password });
      if (error) { setMessage(error.message ?? 'Check your email and password.'); return; }
      if (signIn.status === 'complete') await signIn.finalize({ navigate: noop });
      else if (signIn.status === 'needs_client_trust') await signIn.mfa.sendEmailCode();
      else setMessage('This account needs another sign-in step that Tally does not support yet.');
    } else {
      const { error } = await signUp.password({ emailAddress: email.trim(), password });
      if (error) { setMessage(error.message ?? 'Could not create the account.'); return; }
      await signUp.verifications.sendEmailCode();
    }
  });
  const verify = () => wrap(async () => {
    if (needsSignUpCode) {
      await signUp.verifications.verifyEmailCode({ code: code.trim() });
      if ((signUp.status as string) === 'complete') await signUp.finalize({ navigate: noop });
    } else {
      await signIn.mfa.verifyEmailCode({ code: code.trim() });
      if (signIn.status === 'complete') await signIn.finalize({ navigate: noop });
    }
  });
  const google = () => wrap(async () => {
    const { createdSessionId, setActive } = await startSSOFlow({ strategy: 'oauth_google', redirectUrl: AuthSession.makeRedirectUri() });
    if (createdSessionId && setActive) await setActive({ session: createdSessionId, navigate: noop });
    else setMessage('Google sign-in was not completed.');
  });

  const codeStep = needsSignUpCode || needsSignInCode;
  const fieldErr = mode === 'in' ? inErrors.fields : upErrors.fields;
  return (
    <View style={{ gap: 16 }}>
      <View style={{ padding: 22, borderRadius: 28, backgroundColor: c.accent, gap: 8 }}>
        <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' }}>
          <Feather name="users" size={22} color={c.primary} />
        </View>
        <T v="h2" color={c.accentForeground}>Keep a few people in your corner</T>
        <T v="body" color={c.accentForeground}>Friends is optional. Sharing starts off for everyone, and you pick exactly what each friend sees. Your habits, entries, notes and quit data stay on this phone whether or not you have an account.</T>
      </View>
      <Card style={{ gap: 14 }}>
        {codeStep ? (
          <>
            <T v="h3">Check your email</T>
            <T v="small" muted>Enter the code we sent to {email || 'your address'}.</T>
            <Field label="Verification code" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" error={(upErrors.fields.code ?? inErrors.fields.code)?.message} testID="friends-code" />
            <Button label="Verify" icon="check" onPress={() => void verify()} disabled={working || code.trim().length < 4} testID="friends-verify" />
            <Button label="Start over" variant="ghost" onPress={() => { setCode(''); signIn.reset(); void signUp.reset?.(); }} />
          </>
        ) : (
          <>
            <View style={{ flexDirection: 'row', backgroundColor: c.secondary, borderRadius: 14, padding: 4 }}>
              {([['in', 'Sign in'], ['up', 'Create account']] as const).map(([k, l]) => (
                <Pressable key={k} onPress={() => { setMode(k); setMessage(null); }} accessibilityRole="button" accessibilityState={{ selected: mode === k }}
                  style={{ flex: 1, paddingVertical: 10, borderRadius: 11, alignItems: 'center', backgroundColor: mode === k ? c.card : 'transparent' }}>
                  <T v="small" style={{ fontFamily: 'Inter_600SemiBold' }}>{l}</T>
                </Pressable>
              ))}
            </View>
            <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" placeholder="you@example.com"
              error={(mode === 'in' ? inErrors.fields.identifier : upErrors.fields.emailAddress)?.message} testID="friends-email" />
            <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
              error={fieldErr.password?.message} testID="friends-password" />
            <Button label={mode === 'in' ? 'Sign in' : 'Create account'} onPress={() => void submit()} disabled={working || !email.trim() || !password} testID="friends-submit" />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1, height: 1, backgroundColor: c.border }} /><T v="small" muted>or</T><View style={{ flex: 1, height: 1, backgroundColor: c.border }} />
            </View>
            <Button label="Continue with Google" icon="globe" variant="soft" onPress={() => void google()} disabled={working} testID="friends-google" />
          </>
        )}
        {message ? <T v="small" color={c.destructive} accessibilityLiveRegion="polite">{message}</T> : null}
      </Card>
      <T v="small" muted style={{ textAlign: 'center' }}>Only your display name, friend code and what you choose to share are stored on the server.</T>
    </View>
  );
}
