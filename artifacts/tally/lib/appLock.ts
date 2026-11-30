import * as LocalAuthentication from 'expo-local-authentication';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
let authenticating = false;
export const isAuthenticating = () => authenticating;

export async function lockAvailability(): Promise<{ available: boolean; label: string; detail: string }> {
  const hardware = await LocalAuthentication.hasHardwareAsync();
  const level = await LocalAuthentication.getEnrolledLevelAsync();
  const available = level !== LocalAuthentication.SecurityLevel.NONE;
  const expoGo = Constants.appOwnership === 'expo';
  return { available, label: 'Device authentication',
    detail: !available ? 'Set up a device passcode or biometric authentication in Phone Settings first.'
      : Platform.OS === 'ios' && expoGo ? 'Uses your device passcode or Touch ID in Expo Go. Face ID requires the Phase 6 development build.'
        : hardware ? 'Unlock with biometrics or your device passcode whenever you return to Tally.' : 'Unlock with your device passcode whenever you return to Tally.' };
}
export async function authenticate(): Promise<{ success: boolean; error?: string }> {
  if (authenticating) return { success: false, error: 'An authentication request is already open.' };
  authenticating = true;
  try {
    if (!(await lockAvailability()).available) return { success: false, error: 'No device authentication is configured.' };
    const result = await LocalAuthentication.authenticateAsync({ promptMessage: 'Unlock Tally', cancelLabel: 'Cancel', fallbackLabel: 'Use device passcode', disableDeviceFallback: false });
    return result.success ? { success: true } : { success: false, error: 'Authentication was not completed. Your data remains locked.' };
  } catch { return { success: false, error: 'Device authentication is unavailable. Try again on your iPhone.' }; }
  finally { authenticating = false; }
}
