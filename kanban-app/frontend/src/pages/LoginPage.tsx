import { useState } from 'react'
import { isAxiosError } from 'axios'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../contexts/AuthContext'
import { authService } from '../services/auth.service'
import LangToggle from '../components/LangToggle'
import ThemeToggle from '../components/ThemeToggle'
import { IconAlert, IconCheck, Logo } from '../components/icons'

// Decorative mini board for the brand panel
const PREVIEW = [
  { key: 'preview_todo', color: 'bg-sky-400', cards: [72, 54] },
  { key: 'preview_doing', color: 'bg-amber-400', cards: [64, 80, 48] },
  { key: 'preview_done', color: 'bg-emerald-400', cards: [58] },
]

export default function LoginPage() {
  const { login } = useAuth()
  const { t } = useTranslation()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (mode === 'register') {
        await authService.register(email, password, fullName)
      }
      const token = await authService.login(email, password)
      await login(token.access_token)
    } catch (err) {
      const status = isAxiosError(err) ? err.response?.status : undefined
      const detail = isAxiosError(err) ? err.response?.data?.detail : undefined
      if (status === 429) setError(t('auth.too_many_attempts'))
      else if (status === 401) setError(t('auth.invalid_credentials'))
      // 422 responses carry a list of validation errors, not a string
      else setError(typeof detail === 'string' ? detail : t('auth.generic_error'))
    } finally {
      setLoading(false)
    }
  }

  const switchMode = () => {
    setMode(mode === 'login' ? 'register' : 'login')
    setError('')
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-gray-950 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -top-32 -left-24 h-96 w-96 rounded-full bg-indigo-600/40 blur-3xl" />
        <div className="pointer-events-none absolute -right-24 -bottom-32 h-[28rem] w-[28rem] rounded-full bg-violet-600/30 blur-3xl" />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '44px 44px' }}
        />

        <div className="relative flex items-center gap-2.5">
          <Logo size={34} />
          <span className="text-lg font-semibold tracking-tight">KanbanApp</span>
        </div>

        <div className="relative max-w-lg">
          <h2 className="text-4xl leading-tight font-semibold tracking-tight">{t('auth.hero_title')}</h2>
          <p className="mt-4 text-base text-gray-400">{t('auth.hero_subtitle')}</p>
          <ul className="mt-8 space-y-3">
            {[1, 2, 3].map((i) => (
              <li key={i} className="flex items-center gap-3 text-sm text-gray-300">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-500/20 text-indigo-300">
                  <IconCheck size={12} strokeWidth={3} />
                </span>
                {t(`auth.hero_point_${i}`)}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex gap-3" aria-hidden="true">
          {PREVIEW.map((col, ci) => (
            <div
              key={col.key}
              className="w-40 animate-slide-up rounded-2xl border border-white/10 bg-white/[0.04] p-3 backdrop-blur"
              style={{ animationDelay: `${150 + ci * 120}ms` }}
            >
              <div className="mb-3 flex items-center gap-2 text-xs font-medium text-gray-300">
                <span className={`h-2 w-2 rounded-full ${col.color}`} />
                {t(`auth.${col.key}`)}
              </div>
              <div className="space-y-2">
                {col.cards.map((w, i) => (
                  <div key={i} className="rounded-lg border border-white/10 bg-white/[0.06] p-2.5">
                    <div className="h-1.5 rounded-full bg-white/30" style={{ width: `${w}%` }} />
                    <div className="mt-2 h-1.5 w-1/3 rounded-full bg-white/10" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </aside>

      {/* Form */}
      <main className="app-bg relative flex items-center justify-center p-6">
        <div className="absolute top-4 right-4 flex gap-1">
          <LangToggle />
          <ThemeToggle />
        </div>

        <div className="w-full max-w-sm animate-slide-up">
          <div className="mb-8">
            <div className="mb-6 lg:hidden"><Logo size={40} /></div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {mode === 'login' ? t('auth.sign_in_title') : t('auth.create_account_title')}
            </h1>
            <p className="mt-1.5 text-sm text-gray-500 dark:text-gray-400">
              {mode === 'login' ? t('auth.no_account') : t('auth.already_account')}{' '}
              <button onClick={switchMode} className="font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400">
                {mode === 'login' ? t('auth.sign_up_link') : t('auth.sign_in_link')}
              </button>
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div className="animate-fade-in">
                <label className="label" htmlFor="full_name">{t('auth.full_name')}</label>
                <input
                  id="full_name"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  className="input"
                  placeholder={t('auth.full_name_placeholder')}
                />
              </div>
            )}

            <div>
              <label className="label" htmlFor="email">{t('auth.email')}</label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="input"
                placeholder={t('auth.email_placeholder')}
              />
            </div>

            <div>
              <label className="label" htmlFor="password">{t('auth.password')}</label>
              <input
                id="password"
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                className="input"
                placeholder={t('auth.password_placeholder')}
              />
            </div>

            {error && (
              <div role="alert" className="flex animate-fade-in items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400">
                <IconAlert size={16} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button type="submit" disabled={loading} className="btn-primary w-full !py-2.5">
              {loading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
              {loading ? t('auth.loading') : mode === 'login' ? t('auth.sign_in_btn') : t('auth.register_btn')}
            </button>
          </form>
        </div>
      </main>
    </div>
  )
}
