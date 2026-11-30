import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './en.json'
import es from './es.json'

// Spanish is the default language; a choice made with the toggle is remembered
const saved = localStorage.getItem('lang') ?? 'es'

i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      es: { translation: es },
    },
    lng: saved,
    fallbackLng: 'es',
    interpolation: { escapeValue: false },
  })

// Keep <html lang> in sync for screen readers and browser translation prompts
document.documentElement.lang = i18n.language
i18n.on('languageChanged', (lng) => { document.documentElement.lang = lng })

export default i18n
