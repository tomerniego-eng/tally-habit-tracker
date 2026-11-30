import english from '../locales/en.json';
import type { ReactNode } from 'react';
// English source phrases are stable lookup keys (gettext-style).
// Do not pass personal content to t; shared T also accepts translate={false}.
export const languages = [{ code: 'en', label: 'English' }] as const;
export function t(key: string, values: Record<string, string | number> = {}): string {
  const catalog = english as Record<string, string>;
  const text = Object.hasOwn(catalog, key) ? catalog[key] : key;
  return text.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name: string) => values[name] === undefined ? match : String(values[name]));
}
export function translateChildren(value: ReactNode): ReactNode {
  if (typeof value === 'string') return t(value);
  if (Array.isArray(value)) return value.map(translateChildren);
  return value;
}
