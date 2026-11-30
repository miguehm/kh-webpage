import i18n from 'i18next'
import { initReactI18next, useTranslation } from 'react-i18next'
import en from './locales/en'
import es from './locales/es'

export const LANGUAGES = ['en', 'es'] as const
export type Language = (typeof LANGUAGES)[number]

const LANGUAGE_KEY = 'kh.language'

function storedLanguage(): Language {
  try {
    const value = localStorage.getItem(LANGUAGE_KEY)
    if (value === 'es' || value === 'en') return value
  } catch {
    // ignore
  }
  return 'en'
}

function applyDocumentLanguage(language: string): void {
  if (typeof document === 'undefined') return
  document.documentElement.lang = language
  document.title = i18n.t('app.title')
  document
    .querySelector('meta[name="description"]')
    ?.setAttribute('content', i18n.t('app.description'))
}

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    es: { translation: es },
  },
  lng: storedLanguage(),
  fallbackLng: 'en',
  supportedLngs: [...LANGUAGES],
  load: 'currentOnly',
  interpolation: { escapeValue: false },
  returnNull: false,
})

i18n.on('languageChanged', (language) => {
  try {
    localStorage.setItem(LANGUAGE_KEY, language)
  } catch {
    // ignore
  }
  applyDocumentLanguage(language)
})

export function setLanguage(language: Language): Promise<unknown> {
  return i18n.changeLanguage(language)
}

export function useLanguage(): {
  language: Language
  setLanguage: (language: Language) => Promise<unknown>
} {
  const { i18n: instance } = useTranslation()
  const language: Language = instance.language === 'es' ? 'es' : 'en'
  return { language, setLanguage }
}

export default i18n
