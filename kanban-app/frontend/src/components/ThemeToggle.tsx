import { useTranslation } from 'react-i18next'
import { useTheme } from '../contexts/ThemeContext'
import { IconMoon, IconSun } from './icons'

export default function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggleTheme } = useTheme()
  const { t } = useTranslation()
  const label = theme === 'dark' ? t('nav.light_mode') : t('nav.dark_mode')

  return (
    <button onClick={toggleTheme} className={`icon-btn ${className}`} title={label} aria-label={label}>
      {theme === 'dark' ? <IconSun /> : <IconMoon />}
    </button>
  )
}
