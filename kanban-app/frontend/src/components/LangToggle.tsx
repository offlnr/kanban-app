import { useTranslation } from 'react-i18next'

export default function LangToggle({ className = '' }: { className?: string }) {
  const { i18n } = useTranslation()
  const isEN = i18n.language === 'en'

  const toggle = () => {
    const next = isEN ? 'es' : 'en'
    i18n.changeLanguage(next)
    localStorage.setItem('lang', next)
  }

  return (
    <button
      onClick={toggle}
      className={`icon-btn text-[11px] font-semibold tracking-wide ${className}`}
      title={isEN ? 'Cambiar a español' : 'Switch to English'}
    >
      {isEN ? 'ES' : 'EN'}
    </button>
  )
}
