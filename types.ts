export enum Language {
  AR = 'Arabic',
  ZH = 'Chinese (Mandarin)',
  EN = 'English',
  FR = 'French',
  DE = 'German',
  HI = 'Hindi',
  JA = 'Japanese',
  RU = 'Russian',
  ES = 'Spanish',
  VI = 'Vietnamese',
}

export type LanguageCode =
  | 'ar-SA'
  | 'cmn-CN'
  | 'en-US'
  | 'fr-FR'
  | 'de-DE'
  | 'hi-IN'
  | 'ja-JP'
  | 'ru-RU'
  | 'es-ES'
  | 'vi-VN';

export interface LanguageOption {
  code: LanguageCode;
  name: Language;
}

export interface Turn {
  id: string;
  input: string;
  output: string;
  sourceLang: LanguageOption;
  targetLang: LanguageOption;
}

export interface Favorite {
  id: string;
  sourceLang: LanguageOption;
  targetLang: LanguageOption;
  sourceText: string;
  targetText: string;
}
