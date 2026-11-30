import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { useConfirm } from '../contexts/ConfirmContext'
import { projectsService } from '../services/projects.service'
import { prefetchProjectData } from '../services/projectData'
import AppHeader from '../components/AppHeader'
import { gradientFor, initialsOf } from '../components/UserAvatar'
import { IconCalendar, IconChevronRight, IconFolder, IconPlus, IconTrash, IconX } from '../components/icons'
import type { Project } from '../types'

export default function DashboardPage() {
  const { user } = useAuth()
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [newName, setNewName] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    projectsService.list().then(setProjects).finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (!showForm) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setShowForm(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [showForm])

  const handleDelete = async (e: React.MouseEvent, project: Project) => {
    e.stopPropagation()
    const ok = await confirm({
      title: t('dashboard.delete_title'),
      message: t('dashboard.delete_msg', { name: project.name }),
      danger: true,
    })
    if (!ok) return
    try {
      await projectsService.remove(project.id)
      setProjects((prev) => prev.filter((p) => p.id !== project.id))
      toast.success(t('dashboard.delete_title'))
    } catch {
      toast.error('Error')
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newName.trim()) return
    setCreating(true)
    try {
      const project = await projectsService.create(newName.trim(), newDesc.trim() || undefined)
      setProjects((prev) => [project, ...prev])
      setNewName('')
      setNewDesc('')
      setShowForm(false)
    } catch {
      toast.error('Error')
    } finally {
      setCreating(false)
    }
  }

  const firstName = user?.full_name?.split(' ')[0] ?? ''

  return (
    <div className="app-bg min-h-screen">
      <AppHeader />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="animate-slide-up">
            <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">{t('dashboard.my_projects')}</p>
            <h2 className="mt-1 text-3xl font-semibold tracking-tight">{t('dashboard.greeting', { name: firstName })}</h2>
            <p className="mt-2 max-w-lg text-sm text-gray-500 dark:text-gray-400">{t('dashboard.subtitle')}</p>
          </div>
          <button onClick={() => setShowForm(true)} className="btn-primary self-start sm:self-auto">
            <IconPlus /> {t('dashboard.new_project')}
          </button>
        </div>

        {!loading && projects.length > 0 && (
          <p className="mb-3 text-xs font-medium tracking-wide text-gray-400 uppercase">
            {t('dashboard.project_count', { count: projects.length })}
          </p>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="card animate-pulse p-5" style={{ animationDelay: `${i * 80}ms` }}>
                <div className="mb-4 h-10 w-10 rounded-xl bg-gray-200 dark:bg-gray-800" />
                <div className="mb-2 h-4 w-3/4 rounded-md bg-gray-200 dark:bg-gray-800" />
                <div className="h-3 w-1/2 rounded-md bg-gray-100 dark:bg-gray-800/60" />
                <div className="mt-6 h-3 w-1/3 rounded-md bg-gray-100 dark:bg-gray-800/60" />
              </div>
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="card flex animate-fade-in flex-col items-center border-dashed px-6 py-16 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400">
              <IconFolder size={26} />
            </div>
            <p className="text-gray-500 dark:text-gray-400">{t('dashboard.no_projects')}</p>
            <button onClick={() => setShowForm(true)} className="btn-primary mt-5">
              <IconPlus /> {t('dashboard.create_first')}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((project, i) => (
              <div
                key={project.id}
                role="link"
                tabIndex={0}
                onClick={() => navigate(`/projects/${project.id}`)}
                onKeyDown={(e) => e.key === 'Enter' && navigate(`/projects/${project.id}`)}
                onPointerEnter={() => {
                  // Hovering usually means a click is coming: start loading the board
                  void import('./ProjectPage')
                  prefetchProjectData(project.id)
                }}
                className="card group relative flex animate-slide-up cursor-pointer flex-col p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-elevated dark:hover:border-indigo-500/30"
                style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}
              >
                <button
                  onClick={(e) => handleDelete(e, project)}
                  className="icon-btn-sm absolute top-3 right-3 opacity-0 group-hover:opacity-100 focus:opacity-100 hover:!bg-red-50 hover:!text-red-600 dark:hover:!bg-red-500/10 dark:hover:!text-red-400"
                  title={t('dashboard.delete_title')}
                  aria-label={t('dashboard.delete_title')}
                >
                  <IconTrash size={14} />
                </button>

                <div className={`mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${gradientFor(project.name)} text-sm font-semibold text-white shadow-card`}>
                  {initialsOf(project.name)}
                </div>
                <h3 className="truncate pr-6 font-semibold tracking-tight">{project.name}</h3>
                <p className="mt-1 line-clamp-2 min-h-10 text-sm text-gray-500 dark:text-gray-400">
                  {project.description ?? '—'}
                </p>
                <div className="mt-5 flex items-center justify-between border-t border-gray-100 pt-3 text-xs text-gray-400 dark:border-white/5">
                  <span className="flex items-center gap-1.5">
                    <IconCalendar size={13} />
                    {new Date(project.created_at).toLocaleDateString(i18n.language, { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                  <span className="flex items-center gap-0.5 font-medium text-indigo-600 opacity-0 transition-opacity group-hover:opacity-100 dark:text-indigo-400">
                    {t('dashboard.open_project')} <IconChevronRight size={14} />
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* New project dialog */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-gray-950/40 p-4 backdrop-blur-sm" onClick={() => setShowForm(false)}>
          <form
            onSubmit={handleCreate}
            onClick={(e) => e.stopPropagation()}
            className="card w-full max-w-md animate-scale-in p-6 shadow-elevated"
          >
            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-lg font-semibold tracking-tight">{t('dashboard.new_project_title')}</h3>
              <button type="button" onClick={() => setShowForm(false)} className="icon-btn-sm" aria-label={t('common.cancel')}>
                <IconX size={16} />
              </button>
            </div>
            <div className="space-y-3">
              <input
                autoFocus
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={t('dashboard.project_name_placeholder')}
                className="input"
                required
              />
              <textarea
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder={t('dashboard.description_placeholder')}
                rows={3}
                className="input resize-none"
              />
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => setShowForm(false)} className="btn-ghost">
                {t('common.cancel')}
              </button>
              <button type="submit" disabled={creating} className="btn-primary">
                {creating ? t('common.creating') : t('dashboard.create_btn')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
