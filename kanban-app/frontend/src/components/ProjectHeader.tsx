import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AppHeader from './AppHeader'
import { IconChevronLeft, IconDownload, IconHelp } from './icons'

export type ProjectTab = 'kanban' | 'wbs' | 'members' | 'summary'

interface Props {
  projectId: number
  title?: string
  active: ProjectTab
  readOnly?: boolean
  onHelp?: () => void
  onExport?: () => void
  /** Extra page-specific actions, rendered before the export button */
  actions?: ReactNode
}

const TABS: { key: ProjectTab; path: string }[] = [
  { key: 'kanban', path: '' },
  { key: 'wbs', path: '/edt' },
  { key: 'members', path: '/members' },
  { key: 'summary', path: '/summary' },
]

export default function ProjectHeader({ projectId, title, active, readOnly, onHelp, onExport, actions }: Props) {
  const { t } = useTranslation()
  const navigate = useNavigate()

  const tabs = (
    <nav className="flex w-max items-center gap-0.5 rounded-xl bg-gray-100/80 p-1 dark:bg-white/5">
      {TABS.map(({ key, path }) =>
        key === active ? (
          <span key={key} className="tab-active" aria-current="page">{t(`nav.${key}`)}</span>
        ) : (
          <Link key={key} to={`/projects/${projectId}${path}`} className="tab">{t(`nav.${key}`)}</Link>
        ),
      )}
    </nav>
  )

  return (
    <AppHeader
      left={
        <>
          <button onClick={() => navigate('/dashboard')} className="icon-btn -ml-2" title={t('nav.back')} aria-label={t('nav.back')}>
            <IconChevronLeft size={18} />
          </button>
          <h1 className="truncate font-semibold tracking-tight">{title}</h1>
          {readOnly && (
            <span className="hidden shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-amber-200 ring-inset sm:inline dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-500/20">
              {t('nav.read_only')}
            </span>
          )}
          <div className="ml-3 hidden lg:block">{tabs}</div>
        </>
      }
      right={
        <>
          {actions}
          {onHelp && (
            <button onClick={onHelp} className="icon-btn" title={t('nav.how_to_use')} aria-label={t('nav.how_to_use')}>
              <IconHelp />
            </button>
          )}
          {onExport && (
            <button onClick={onExport} className="btn-secondary mr-1 !px-2.5 !py-1.5 text-xs" title={t('nav.export_excel')}>
              <IconDownload size={14} className="text-emerald-600 dark:text-emerald-400" />
              <span className="hidden sm:inline">Excel</span>
            </button>
          )}
        </>
      }
    >
      <div className="overflow-x-auto px-4 pb-2.5 sm:px-6 lg:hidden">{tabs}</div>
    </AppHeader>
  )
}
