import * as Contacts from 'expo-contacts';
export interface PickedSupportContact { name: string; phones: { label: string; number: string }[] }
export async function pickSupportContact(): Promise<PickedSupportContact | null> {
  const permission = await Contacts.requestPermissionsAsync();
  if (!permission.granted) throw new Error('Contacts access was not allowed. You can allow it in Phone Settings or enter a contact manually.');
  const contact = await Contacts.Contact.presentPicker();
  if (!contact) return null;
  const details = await contact.getDetails([Contacts.ContactField.FULL_NAME, Contacts.ContactField.PHONES]);
  const name = (details.fullName ?? '').trim();
  const phones = (details.phones ?? []).map(phone => ({ label: phone.label ?? 'Phone', number: (phone.number ?? '').replace(/[.\u00a0]/g, ' ').trim() }))
    .filter(phone => /^\+?[\d ()-]{3,}$/.test(phone.number));
  if (!phones.length) throw new Error('This contact has no usable phone number. Choose another contact or enter the number manually.');
  return { name: name || 'Support contact', phones };
}
