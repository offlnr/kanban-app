import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import ProjectHeader from '../components/ProjectHeader'
import { IconEye, IconPencil, IconX } from '../components/icons'
import HelpModal from '../components/HelpModal'
import PageLoader from '../components/PageLoader'
import { useToast } from '../contexts/ToastContext'
import { useConfirm } from '../contexts/ConfirmContext'
import { ProjectRoleProvider } from '../contexts/ProjectRoleContext'
import { projectsService } from '../services/projects.service'
import { phasesService } from '../services/phases.service'
import { workPackagesService } from '../services/workPackages.service'
import { tasksService } from '../services/tasks.service'
import { kanbanColumnsService } from '../services/kanbanColumns.service'
import { exportProjectToExcel } from '../utils/exportToExcel'
import type { Project, Phase, WorkPackage, Task } from '../types'

interface WPWithTasks extends WorkPackage {
  tasks: Task[]
}
interface PhaseWithWPs extends Phase {
  workPackages: WPWithTasks[]
}

function InlineForm({
  placeholder,
  onSave,
  onCancel,
}: {
  placeholder: string
  onSave: (value: string) => Promise<void>
  onCancel: () => void
}) {
  const [value, setValue] = useState('')
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!value.trim()) return
    setSaving(true)
    try {
      await onSave(value.trim())
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex gap-2">
      <input
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        className="flex-1 text-sm border border-gray-300 dark:border-white/10 rounded-lg px-3 py-1.5 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        required
      />
      <button
        type="submit"
        disabled={saving}
        className="bg-gradient-to-b from-indigo-500 to-indigo-600 hover:to-violet-600 shadow-glow disabled:opacity-50 text-white text-xs font-medium px-3 py-1.5 rounded-lg transition-colors"
      >
        {saving ? '...' : 'Guardar'}
      </button>
      <button
        type="button"
        onClick={onCancel}
        className="text-xs text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 px-2"
      >
        <IconX size={13} />
      </button>
    </form>
  )
}

export default function EdtPage() {
  const { id } = useParams<{ id: string }>()
  const projectId = Number(id)
  const navigate = useNavigate()

  const [project, setProject] = useState<Project | null>(null)
  const [phases, setPhases] = useState<PhaseWithWPs[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedPhases, setExpandedPhases] = useState<Set<number>>(new Set())
  const [addingPhase, setAddingPhase] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [userRole, setUserRole] = useState<'owner' | 'editor' | 'viewer'>('viewer')
  const { t } = useTranslation()
  const toast = useToast()
  const confirm = useConfirm()
  const canEdit = userRole === 'owner' || userRole === 'editor'
  const [addingWpForPhase, setAddingWpForPhase] = useState<number | null>(null)
  const [editingPhaseId, setEditingPhaseId] = useState<number | null>(null)
  const [editingWpId, setEditingWpId] = useState<number | null>(null)
  const [editNameValue, setEditNameValue] = useState('')

  useEffect(() => {
    const load = async () => {
      const [proj, phs, allTasks] = await Promise.all([
        projectsService.get(projectId),
        phasesService.list(projectId),
        tasksService.listByProject(projectId),
      ])
      setProject(proj)
      document.title = `${proj.name} | KanbanApp`

      const phasesWithData = await Promise.all(
        phs.map(async (phase) => {
          const wps = await workPackagesService.list(phase.id)
          return {
            ...phase,
            workPackages: wps.map((wp) => ({
              ...wp,
              tasks: allTasks.filter((t) => t.work_package_id === wp.id),
            })),
          }
        })
      )
      setPhases(phasesWithData)
      setExpandedPhases(new Set(phasesWithData.map((p) => p.id)))
      setLoading(false)
    }
    projectsService.getMyRole(projectId).then(setUserRole).catch(() => {})
    load().catch(() => navigate('/dashboard'))
    return () => { document.title = 'KanbanApp' }
  }, [projectId])

  const togglePhase = (id: number) => {
    setExpandedPhases((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  const handleAddPhase = async (name: string) => {
    try {
      const phase = await phasesService.create(projectId, name)
      setPhases((prev) => [...prev, { ...phase, workPackages: [] }])
      setExpandedPhases((prev) => new Set([...prev, phase.id]))
      setAddingPhase(false)
      toast.success(`Fase "${name}" creada`)
    } catch {
      toast.error('No se pudo crear la fase')
    }
  }

  const handleAddWorkPackage = async (phaseId: number, name: string) => {
    try {
      const wp = await workPackagesService.create(phaseId, { name })
      setPhases((prev) =>
        prev.map((p) =>
          p.id === phaseId
            ? { ...p, workPackages: [...p.workPackages, { ...wp, tasks: [] }] }
            : p
        )
      )
      setAddingWpForPhase(null)
      toast.success(`Paquete "${name}" creado`)
    } catch {
      toast.error('No se pudo crear el paquete de trabajo')
    }
  }

  const startEditPhase = (phase: PhaseWithWPs) => {
    setEditingPhaseId(phase.id)
    setEditNameValue(phase.name)
  }

  const saveEditPhase = async (phaseId: number) => {
    const trimmed = editNameValue.trim()
    setEditingPhaseId(null)
    if (!trimmed) return
    await phasesService.update(phaseId, { name: trimmed })
    setPhases((prev) => prev.map((p) => p.id === phaseId ? { ...p, name: trimmed } : p))
  }

  const startEditWp = (wp: WPWithTasks) => {
    setEditingWpId(wp.id)
    setEditNameValue(wp.name)
  }

  const saveEditWp = async (phaseId: number, wpId: number) => {
    const trimmed = editNameValue.trim()
    setEditingWpId(null)
    if (!trimmed) return
    await workPackagesService.update(wpId, { name: trimmed })
    setPhases((prev) =>
      prev.map((p) =>
        p.id === phaseId
          ? { ...p, workPackages: p.workPackages.map((wp) => wp.id === wpId ? { ...wp, name: trimmed } : wp) }
          : p
      )
    )
  }

  const handleDeletePhase = async (phaseId: number, phaseName: string) => {
    const ok = await confirm({
      title: t('edt.delete_phase_title'),
      message: t('edt.delete_phase_msg', { name: phaseName }),
      danger: true,
    })
    if (!ok) return
    try {
      await phasesService.remove(phaseId)
      setPhases((prev) => prev.filter((p) => p.id !== phaseId))
      toast.success(`Fase "${phaseName}" eliminada`)
    } catch {
      toast.error('No se pudo eliminar la fase')
    }
  }

  const handleDeleteWorkPackage = async (phaseId: number, wpId: number, wpName: string) => {
    const ok = await confirm({
      title: t('edt.delete_wp_title'),
      message: t('edt.delete_wp_msg', { name: wpName }),
      danger: true,
    })
    if (!ok) return
    try {
      await workPackagesService.remove(wpId)
      setPhases((prev) =>
        prev.map((p) =>
          p.id === phaseId
            ? { ...p, workPackages: p.workPackages.filter((wp) => wp.id !== wpId) }
            : p
        )
      )
      toast.success(`Paquete "${wpName}" eliminado`)
    } catch {
      toast.error('No se pudo eliminar el paquete')
    }
  }

  const handleExport = async () => {
    const columns = await kanbanColumnsService.list(projectId)
    const allWps: WorkPackage[] = phases.flatMap((p) =>
      p.workPackages.map(({ tasks: _, ...wp }) => wp as WorkPackage)
    )
    const allTasks: Task[] = phases.flatMap((p) => p.workPackages.flatMap((wp) => wp.tasks))
    const flatPhases: Phase[] = phases.map(({ workPackages: _, ...p }) => p as Phase)
    exportProjectToExcel({
      projectName: project?.name ?? 'proyecto',
      columns,
      tasks: allTasks,
      phases: flatPhases,
      workPackages: allWps,
    })
  }

  const totalHours = (tasks: Task[]) =>
    tasks.reduce((acc, t) => acc + (t.estimated_hours ?? 0), 0)

  if (loading) {
    return <PageLoader />
  }

  return (
    <ProjectRoleProvider value={userRole}>
    <div className="app-bg min-h-screen flex flex-col">
      <ProjectHeader
        projectId={projectId}
        title={project?.name}
        active="wbs"
        readOnly={!canEdit}
        onHelp={() => setShowHelp(true)}
        onExport={handleExport}
      />

      {/* Viewer banner */}
      {!canEdit && (
        <div className="bg-amber-50/80 dark:bg-amber-500/10 border-b border-amber-200/70 dark:border-amber-500/20 px-4 sm:px-6 py-2.5 flex items-center gap-2 text-sm text-amber-800 dark:text-amber-300">
          <IconEye size={16} className="shrink-0" />
          <span dangerouslySetInnerHTML={{ __html: t('edt.viewer_banner') }} />
        </div>
      )}

      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{t('edt.title')}</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">{t('edt.subtitle')}</p>
          </div>
          {canEdit && !addingPhase && (
            <button
              onClick={() => setAddingPhase(true)}
              className="bg-gradient-to-b from-indigo-500 to-indigo-600 hover:to-violet-600 shadow-glow text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
            >
              {t('edt.new_phase')}
            </button>
          )}
        </div>

        {/* New phase form */}
        {addingPhase && (
          <div className="bg-white dark:bg-gray-900 border border-indigo-200 dark:border-indigo-700 rounded-xl p-4 mb-4 shadow-sm">
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-2 font-medium">{t('edt.new_phase_label')}</p>
            <InlineForm
              placeholder={t('edt.phase_placeholder')}
              onSave={handleAddPhase}
              onCancel={() => setAddingPhase(false)}
            />
          </div>
        )}

        {phases.length === 0 && !addingPhase ? (
          <div className="text-center py-16 border-2 border-dashed border-gray-200 dark:border-white/10 rounded-xl bg-white dark:bg-gray-900">
            <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-950 rounded-xl flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </div>
            <p className="text-gray-700 dark:text-gray-300 font-medium mb-1">{t('edt.no_phases_title')}</p>
            <p className="text-gray-400 dark:text-gray-500 text-sm mb-5">{t('edt.no_phases_desc')}</p>
            <button
              onClick={() => setAddingPhase(true)}
              className="bg-gradient-to-b from-indigo-500 to-indigo-600 hover:to-violet-600 shadow-glow text-white text-sm font-medium px-5 py-2.5 rounded-lg transition-colors"
            >
              {t('edt.create_first')}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {phases.map((phase) => {
              const phaseTasks = phase.workPackages.flatMap((wp) => wp.tasks)
              const phaseHours = totalHours(phaseTasks)
              const expanded = expandedPhases.has(phase.id)

              return (
                <div key={phase.id} className="card overflow-hidden">
                  {/* Phase header */}
                  <div className="group flex items-center justify-between px-5 py-4 hover:bg-gray-50 dark:hover:bg-white/5/50 transition-colors">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <button onClick={() => togglePhase(phase.id)} className="text-gray-400 dark:text-gray-500 text-xs shrink-0">
                        {expanded ? '▾' : '▸'}
                      </button>
                      {editingPhaseId === phase.id ? (
                        <input
                          autoFocus
                          value={editNameValue}
                          onChange={(e) => setEditNameValue(e.target.value)}
                          onBlur={() => saveEditPhase(phase.id)}
                          onKeyDown={(e) => { if (e.key === 'Enter') saveEditPhase(phase.id); if (e.key === 'Escape') setEditingPhaseId(null) }}
                          className="flex-1 text-sm font-medium border border-indigo-300 dark:border-indigo-600 rounded px-2 py-0.5 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        />
                      ) : (
                        <button onClick={() => togglePhase(phase.id)} className="text-left min-w-0">
                          <p className="font-medium text-gray-900 dark:text-gray-100 truncate">{phase.name}</p>
                          {phase.description && <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5 truncate">{phase.description}</p>}
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-sm text-gray-400 dark:text-gray-500 shrink-0 ml-3">
                      <span className="hidden sm:inline">{t('edt.packages_count', { count: phase.workPackages.length })}</span>
                      <span>{phaseHours > 0 ? `${phaseHours}h` : '—'}</span>
                      {canEdit && <>
                        <button
                          onClick={() => startEditPhase(phase)}
                          className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 text-gray-300 dark:text-gray-600 hover:text-indigo-500 dark:hover:text-indigo-400 transition-all text-xs p-1 rounded"
                          title={t('edt.rename_phase')}
                        >
                          <IconPencil size={13} />
                        </button>
                        <button
                          onClick={() => handleDeletePhase(phase.id, phase.name)}
                          className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 text-gray-300 dark:text-gray-600 hover:text-red-500 dark:hover:text-red-400 transition-all text-xs p-1 rounded"
                          title={t('edt.delete_phase')}
                        >
                          <IconX size={13} />
                        </button>
                      </>}
                    </div>
                  </div>

                  {/* Work packages */}
                  {expanded && (
                    <div className="border-t border-gray-100 dark:border-white/10">
                      {phase.workPackages.map((wp) => {
                        const wpHours = totalHours(wp.tasks)
                        return (
                          <div key={wp.id} className="border-b border-gray-100 dark:border-white/10 last:border-0">
                            <div className="group flex items-center justify-between px-5 py-2.5 pl-8 sm:pl-12 bg-gray-50 dark:bg-gray-700/40">
                              <div className="flex-1 min-w-0 mr-3">
                                {editingWpId === wp.id ? (
                                  <input
                                    autoFocus
                                    value={editNameValue}
                                    onChange={(e) => setEditNameValue(e.target.value)}
                                    onBlur={() => saveEditWp(phase.id, wp.id)}
                                    onKeyDown={(e) => { if (e.key === 'Enter') saveEditWp(phase.id, wp.id); if (e.key === 'Escape') setEditingWpId(null) }}
                                    className="w-full text-sm font-medium border border-indigo-300 dark:border-indigo-600 rounded px-2 py-0.5 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                  />
                                ) : (
                                  <>
                                    <p className="text-sm font-medium text-gray-700 dark:text-gray-300 truncate">{wp.name}</p>
                                    {wp.acceptance_criteria && (
                                      <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5 truncate">✓ {wp.acceptance_criteria}</p>
                                    )}
                                  </>
                                )}
                              </div>
                              <div className="flex items-center gap-2 text-xs text-gray-400 dark:text-gray-500 shrink-0">
                                <span>{t('edt.tasks_count', { count: wp.tasks.length })}</span>
                                <span>{wpHours > 0 ? `${wpHours}h` : '—'}</span>
                                {canEdit && <>
                                  <button
                                    onClick={() => startEditWp(wp)}
                                    className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 text-gray-300 dark:text-gray-600 hover:text-indigo-500 dark:hover:text-indigo-400 transition-all p-1 rounded"
                                    title={t('edt.rename_wp')}
                                  >
                                    <IconPencil size={13} />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteWorkPackage(phase.id, wp.id, wp.name)}
                                    className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 text-gray-300 dark:text-gray-600 hover:text-red-500 dark:hover:text-red-400 transition-all p-1 rounded"
                                    title={t('edt.delete_wp')}
                                  >
                                    <IconX size={13} />
                                  </button>
                                </>}
                              </div>
                            </div>
                            {wp.tasks.length > 0 && (
                              <div className="pl-14 sm:pl-20 pr-5 py-2 space-y-1">
                                {wp.tasks.map((task) => (
                                  <div key={task.id} className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 py-0.5">
                                    <span className="truncate">{task.title}</span>
                                    <span className="ml-4 text-gray-400 dark:text-gray-500 shrink-0">
                                      {task.estimated_hours != null ? `${task.estimated_hours}h` : '—'}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )
                      })}

                      {/* Add work package */}
                      {canEdit && (
                        <div className="px-5 py-3 pl-8 sm:pl-12 bg-gray-50 dark:bg-gray-700/40 border-t border-gray-100 dark:border-white/10">
                          {addingWpForPhase === phase.id ? (
                            <InlineForm
                              placeholder="Nombre del paquete de trabajo"
                              onSave={(name) => handleAddWorkPackage(phase.id, name)}
                              onCancel={() => setAddingWpForPhase(null)}
                            />
                          ) : (
                            <button
                              onClick={() => setAddingWpForPhase(phase.id)}
                              className="text-xs text-indigo-500 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 font-medium transition-colors"
                            >
                              {t('edt.add_wp')}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </main>
      {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}
    </div>
    </ProjectRoleProvider>
  )
}
