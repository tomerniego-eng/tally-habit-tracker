export type NumberLocale = 'system' | 'en-AU' | 'en-US' | 'de-DE' | 'fr-FR';
let locale: string | undefined;
export function configureNumberFormat(preference: NumberLocale = 'system', deviceLocale?: string) {
  locale = preference === 'system' ? deviceLocale : preference;
}
export const currentNumberLocale = () => locale;
export function formatNumber(value: number, options: Intl.NumberFormatOptions = {}): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2, ...options }).format(value);
}
export function formatMoney(value: number, currency: string): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: Math.abs(value) >= 1000 ? 0 : 2 }).format(value);
}
