import { useUi } from '../stores/uiStore';
import { en, type MessageKey } from './en';

type Dictionary = Partial<Record<MessageKey, string>>;

/** Registered languages. Add new dictionaries here. */
export const LANGUAGES: Record<string, { label: string; dict: Dictionary }> = {
  en: { label: 'English', dict: en },
};

export function translate(lang: string, key: MessageKey, vars?: Record<string, string | number>): string {
  const dict = LANGUAGES[lang]?.dict ?? en;
  let text: string = dict[key] ?? en[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{${k}}`, String(v));
  return text;
}

/** React hook: `const t = useT(); t('menu.playNow')`. */
export function useT() {
  const lang = useUi((s) => s.settings.language);
  return (key: MessageKey, vars?: Record<string, string | number>) => translate(lang, key, vars);
}

export type { MessageKey };
