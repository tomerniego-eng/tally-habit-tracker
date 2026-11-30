import type { PickedSupportContact } from './supportContacts';
export async function pickSupportContact(): Promise<PickedSupportContact | null> {
  throw new Error('Phone contact selection is available in the iPhone app. Enter a contact manually in this browser preview.');
}
