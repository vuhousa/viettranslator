import { Language, type LanguageOption } from './types.ts';

// FIX: Explicitly type the array before sorting to provide context to the compiler,
// ensuring that the string literals for 'code' are checked against the LanguageCode type.
const unsortedLanguages: LanguageOption[] = [
  { code: 'vi-VN', name: Language.VI },
  { code: 'en-US', name: Language.EN },
  { code: 'es-ES', name: Language.ES },
  { code: 'fr-FR', name: Language.FR },
  { code: 'de-DE', name: Language.DE },
  { code: 'ja-JP', name: Language.JA },
  { code: 'cmn-CN', name: Language.ZH },
  { code: 'hi-IN', name: Language.HI },
  { code: 'ru-RU', name: Language.RU },
  { code: 'ar-SA', name: Language.AR },
];

export const LANGUAGES: LanguageOption[] = unsortedLanguages.sort((a, b) => a.name.localeCompare(b.name));