import { createI18n } from 'vue-i18n'
import zh from './zh-CN.json'
import tw from './zh-TW.json'
import en from './en.json'

export const languages = [
  { value: 'zh-CN', label: '简体中文' },
  { value: 'zh-TW', label: '繁體中文' },
  { value: 'en', label: 'English' },
]

export function browserLocale(language: string) {
  try {
    const locale = new Intl.Locale(language)
    if (locale.language === 'en') return 'en'
    if (locale.language === 'zh' && locale.maximize().script === 'Hant') return 'zh-TW'
  } catch { /* Fall back for invalid language tags. */ }
  return 'zh-CN'
}

function initialLocale() {
  try {
    const saved = localStorage.getItem('indexer-locale')
    if (saved === 'zh-CN' || saved === 'zh-TW' || saved === 'en') return saved
  } catch { /* Storage is optional. */ }
  return browserLocale(globalThis.navigator?.language ?? 'zh-CN')
}

export const i18n = createI18n({
  legacy: false,
  locale: initialLocale(),
  fallbackLocale: 'zh-CN',
  messages: { 'zh-CN': zh, 'zh-TW': tw satisfies typeof zh, en: en satisfies typeof zh },
})
export const { t, locale } = i18n.global
