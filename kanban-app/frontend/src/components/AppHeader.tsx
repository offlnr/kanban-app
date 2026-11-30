import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../contexts/AuthContext'
import LangToggle from './LangToggle'
import ThemeToggle from './ThemeToggle'
import UserAvatar from './UserAvatar'
import { IconLogout, IconUser, Logo } from './icons'

/** Top bar shared by every page: brand (or custom left slot), global toggles and user menu. */
export default function AppHeader({ left, right, children }: { left?: ReactNode; right?: ReactNode; children?: ReactNode }) {
  const { user, logout } = useAuth()
  const { t } = useTranslation()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) return
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  const name = user?.full_name ?? user?.email ?? '?'

  return (
    <header className="glass-header shrink-0">
      <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          {left ?? (
            <Link to="/dashboard" className="flex items-center gap-2.5">
              <Logo size={30} />
              <span className="font-semibold tracking-tight">KanbanApp</span>
            </Link>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {right}
          <LangToggle />
          <ThemeToggle />

          <div className="relative ml-1" ref={menuRef}>
            <button
              onClick={() => setMenuOpen((v) => !v)}
              className="flex items-center rounded-full transition-transform hover:scale-105"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              title={t('dashboard.my_profile')}
            >
              <UserAvatar name={name} avatarUrl={user?.avatar_url} />
            </button>

            {menuOpen && (
              <div role="menu" className="card absolute right-0 top-11 z-40 w-60 origin-top-right animate-scale-in p-1.5 shadow-elevated">
                <div className="px-3 py-2.5">
                  <p className="truncate text-sm font-medium">{user?.full_name}</p>
                  <p className="truncate text-xs text-gray-500 dark:text-gray-400">{user?.email}</p>
                </div>
                <div className="my-1 h-px bg-gray-100 dark:bg-white/5" />
                <Link to="/profile" role="menuitem" onClick={() => setMenuOpen(false)} className="btn-ghost w-full justify-start">
                  <IconUser /> {t('dashboard.my_profile')}
                </Link>
                <button role="menuitem" onClick={logout} className="btn-ghost w-full justify-start hover:!text-red-600 dark:hover:!text-red-400">
                  <IconLogout /> {t('dashboard.sign_out')}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      {children}
    </header>
  )
}
