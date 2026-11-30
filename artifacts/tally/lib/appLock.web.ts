export const isAuthenticating = () => false;
export async function lockAvailability(): Promise<{ available: boolean; label: string; detail: string }> {
  return { available: false, label: 'Device authentication', detail: 'App lock is available on your iPhone, not in browser preview.' };
}
export async function authenticate(): Promise<{ success: boolean; error?: string }> {
  return { success: false, error: 'Device authentication is unavailable in browser preview.' };
}
