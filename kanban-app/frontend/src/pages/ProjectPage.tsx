import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import ProjectHeader from '../components/ProjectHeader'
import { IconEye, IconPanel } from '../components/icons'
import { projectsService } from '../services/projects.service'
import { kanbanColumnsService } from '../services/kanbanColumns.service'
import { tasksService } from '../services/tasks.service'
import { phasesService } from '../services/phases.service'
import { workPackagesService } from '../services/workPackages.service'
import KanbanBoard from '../components/kanban/KanbanBoard'
import KanbanFilters from '../components/kanban/KanbanFilters'
import HelpModal from '../components/HelpModal'
import ProjectStatsPanel from '../components/ProjectStatsPanel'
import PageLoader from '../components/PageLoader'
import { useToast } from '../contexts/ToastContext'
import { useConfirm } from '../contexts/ConfirmContext'
import { ProjectRoleProvider } from '../contexts/ProjectRoleContext'
import { ProjectMembersProvider } from '../contexts/ProjectMembersContext'
import { useAuth } from '../contexts/AuthContext'
import type { AssigneeFilter } from '../components/kanban/KanbanFilters'
import type { NewTaskPayload } from '../components/kanban/kanban.utils'
import type { Project, KanbanColumn, Task, WorkPackage, Phase, TaskPriority, User } from '../types'
import { exportProjectToExcel } from '../utils/exportToExcel'

export default function ProjectPage() {
  const { id } = useParams<{ id: string }>()
  const projectId = Number(id)
  const navigate = useNavigate()

  const [project, setProject] = useState<Project | null>(null)
  const [columns, setColumns] = useState<KanbanColumn[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [workPackages, setWorkPackages] = useState<WorkPackage[]>([])
  const [phases, setPhases] = useState<Phase[]>([])
  const [loading, setLoading] = useState(true)
  const [showHelp, setShowHelp] = useState(false)
  const [showPanel, setShowPanel] = useState(() => window.innerWidth >= 1024)
  const [filterPriorities, setFilterPriorities] = useState<TaskPriority[]>([])
  const [filterWpId, setFilterWpId] = useState<number | null>(null)
  const [filterAssignee, setFilterAssignee] = useState<AssigneeFilter>('all')
  const [members, setMembers] = useState<User[]>([])
  const [userRole, setUserRole] = useState<'owner' | 'editor' | 'viewer'>('viewer')
  const { user } = useAuth()
  const { t } = useTranslation()
  const toast = useToast()
  const confirm = useConfirm()

  useEffect(() => {
    const load = async () => {
      const [proj, cols, tks, phs] = await Promise.all([
        projectsService.get(projectId),
        kanbanColumnsService.list(projectId),
        tasksService.listByProject(projectId),
        phasesService.list(projectId),
      ])
      setProject(proj)
      document.title = `${proj.name} | KanbanApp`
      setColumns(cols)
      setTasks(tks)
      setPhases(phs)
      const [wpLists, role, membersData] = await Promise.all([
        Promise.all(phs.map((p) => workPackagesService.list(p.id))),
        projectsService.getMyRole(projectId),
        projectsService.getMembers(projectId),
      ])
      setWorkPackages(wpLists.flat())
      setUserRole(role)
      setMembers([membersData.owner, ...membersData.members.map((m) => m.user)])
      setLoading(false)
    }
    load().catch(() => navigate('/dashboard'))
    return () => { document.title = 'KanbanApp' }
  }, [projectId])

  const handleAddColumn = async (name: string) => {
    try {
      const col = await kanbanColumnsService.create(projectId, name, columns.length)
      setColumns((prev) => [...prev, col])
      toast.success(t('project.col_created', { name }))
    } catch {
      toast.error(t('project.col_error'))
    }
  }

  const handleAddTask = async (columnId: number, payload: NewTaskPayload) => {
    // New tasks go to the bottom of the column
    const order = Math.max(-1, ...tasks.filter((t) => t.column_id === columnId).map((t) => t.order)) + 1
    try {
      const task = await tasksService.create({
        order,
        assigned_to: payload.assignedTo,
        column_id: columnId,
        work_package_id: payload.workPackageId,
        title: payload.title,
        description: payload.description,
        priority: payload.priority,
        estimated_hours: payload.estimated_hours,
        due_date: payload.due_date,
      })
      setTasks((prev) => [...prev, task])
      toast.success(t('project.task_created'))
    } catch {
      toast.error(t('project.task_error'))
    }
  }

  const handleDeleteTask = async (taskId: number) => {
    const ok = await confirm({ message: t('project.delete_task_confirm'), danger: true })
    if (!ok) return
    try {
      await tasksService.remove(taskId)
      setTasks((prev) => prev.filter((t) => t.id !== taskId))
      toast.success(t('project.task_deleted'))
    } catch {
      toast.error(t('project.task_delete_error'))
    }
  }

  const handleDeleteColumn = async (columnId: number) => {
    const col = columns.find((c) => c.id === columnId)
    const taskCount = tasks.filter((t) => t.column_id === columnId).length
    const ok = await confirm({
      title: t('project.delete_col_title'),
      message: taskCount > 0
        ? t('project.delete_col_with_tasks', { name: col?.name, count: taskCount })
        : t('project.delete_col_empty', { name: col?.name }),
      danger: true,
    })
    if (!ok) return
    try {
      await kanbanColumnsService.remove(columnId)
      setColumns((prev) => prev.filter((c) => c.id !== columnId))
      setTasks((prev) => prev.filter((t) => t.column_id !== columnId))
      toast.success(t('project.col_deleted'))
    } catch {
      toast.error(t('project.col_delete_error'))
    }
  }

  const handleColorChange = (columnId: number, color: string | null) => {
    setColumns((prev) => prev.map((c) => c.id === columnId ? { ...c, color } : c))
  }

  const isFiltered = filterPriorities.length > 0 || filterWpId !== null || filterAssignee !== 'all'
  const matchesFilters = (task: Task) =>
    (filterPriorities.length === 0 || filterPriorities.includes(task.priority)) &&
    (filterWpId === null || task.work_package_id === filterWpId) &&
    (filterAssignee === 'all' ||
      (filterAssignee === 'me' && task.assigned_to === user?.id) ||
      (filterAssignee === 'none' && task.assigned_to === null) ||
      task.assigned_to === filterAssignee)

  if (loading) {
    return <PageLoader />
  }

  return (
    <ProjectRoleProvider value={userRole}>
    <ProjectMembersProvider value={members}>
    <div className="app-bg h-screen flex flex-col">
      <ProjectHeader
        projectId={projectId}
        title={project?.name}
        active="kanban"
        readOnly={userRole === 'viewer'}
        onHelp={() => setShowHelp(true)}
        onExport={() =>
          exportProjectToExcel({
            projectName: project?.name ?? 'proyecto',
            columns,
            tasks,
            phases,
            workPackages,
          })
        }
        actions={
          <button
            onClick={() => setShowPanel((v) => !v)}
            className={`icon-btn ${showPanel ? '!bg-indigo-50 !text-indigo-600 dark:!bg-indigo-500/10 dark:!text-indigo-400' : ''}`}
            title={showPanel ? t('project.hide_info') : t('project.project_info')}
            aria-pressed={showPanel}
          >
            <IconPanel />
          </button>
        }
      />

      {/* Viewer banner */}
      {userRole === 'viewer' && (
        <div className="bg-amber-50/80 dark:bg-amber-500/10 border-b border-amber-200/70 dark:border-amber-500/20 px-4 sm:px-6 py-2.5 flex items-center gap-2 text-sm text-amber-800 dark:text-amber-300">
          <IconEye size={16} className="shrink-0" />
          <span dangerouslySetInnerHTML={{ __html: t('project.viewer_banner') }} />
        </div>
      )}

      {/* Board + Side panel */}
      <div className="flex-1 flex overflow-hidden">
        <div className="flex-1 overflow-auto p-6">
          {columns.length === 0 && userRole !== 'viewer' && (
            <div className="text-center text-gray-400 dark:text-gray-500 text-sm mb-6">
              <span dangerouslySetInnerHTML={{ __html: t('project.no_columns_msg') }} />
              {' '}{t('project.no_columns_guide')} <button onClick={() => setShowHelp(true)} className="text-indigo-500 dark:text-indigo-400 hover:underline">{t('project.view_guide')}</button>.
            </div>
          )}

          {tasks.length > 0 && (
            <KanbanFilters
              workPackages={workPackages}
              priorities={filterPriorities}
              workPackageId={filterWpId}
              assignee={filterAssignee}
              members={members}
              totalTasks={tasks.length}
              visibleTasks={tasks.filter(matchesFilters).length}
              onPriorityToggle={(p) =>
                setFilterPriorities((prev) =>
                  prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]
                )
              }
              onWorkPackageChange={setFilterWpId}
              onAssigneeChange={setFilterAssignee}
              onClear={() => { setFilterPriorities([]); setFilterWpId(null); setFilterAssignee('all') }}
            />
          )}

          <KanbanBoard
            columns={columns}
            tasks={tasks}
            workPackages={workPackages}
            onTasksChange={setTasks}
            onColumnsChange={setColumns}
            onAddColumn={handleAddColumn}
            onAddTask={handleAddTask}
            onDeleteTask={handleDeleteTask}
            onDeleteColumn={handleDeleteColumn}
            onColorChange={handleColorChange}
            taskFilter={isFiltered ? matchesFilters : undefined}
          />
        </div>

        {showPanel && project && (
          <>
            <div
              className="fixed inset-0 bg-gray-950/30 backdrop-blur-sm z-10 lg:hidden"
              onClick={() => setShowPanel(false)}
            />
            <ProjectStatsPanel
              project={project}
              columns={columns}
              tasks={tasks}
              workPackages={workPackages}
              membersCount={members.length}
              onClose={() => setShowPanel(false)}
            />
          </>
        )}
      </div>

      {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}
    </div>
    </ProjectMembersProvider>
    </ProjectRoleProvider>
  )
}
