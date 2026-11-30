import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { Task } from '../../types'
import TaskEditModal from '../TaskEditModal'
import { useCanEdit } from '../../contexts/ProjectRoleContext'
import { useMember } from '../../contexts/ProjectMembersContext'
import UserAvatar from '../UserAvatar'
import { IconCalendar, IconClock, IconGrip, IconPencil, IconTrash } from '../icons'

const priorityStyles: Record<string, { dot: string; text: string }> = {
  low:      { dot: 'bg-emerald-500', text: 'text-emerald-700 dark:text-emerald-400' },
  medium:   { dot: 'bg-amber-500',   text: 'text-amber-700 dark:text-amber-400' },
  high:     { dot: 'bg-orange-500',  text: 'text-orange-700 dark:text-orange-400' },
  critical: { dot: 'bg-red-500',     text: 'text-red-700 dark:text-red-400' },
}

function dueDateBadge(due_date: string, t: (key: string) => string, locale: string): { label: string; cls: string } {
  const now = new Date(); now.setHours(0, 0, 0, 0)
  const due = new Date(due_date + 'T00:00:00')
  const days = Math.round((due.getTime() - now.getTime()) / 86400000)

  if (days < 0)  return { label: t('due_date.overdue'),  cls: 'bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/10 dark:text-red-400 dark:ring-red-500/20' }
  if (days === 0) return { label: t('due_date.today'),    cls: 'bg-orange-50 text-orange-700 ring-orange-200 dark:bg-orange-500/10 dark:text-orange-400 dark:ring-orange-500/20' }
  if (days === 1) return { label: t('due_date.tomorrow'), cls: 'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-500/20' }
  const label = due.toLocaleDateString(locale, { day: 'numeric', month: 'short' })
  return {
    label,
    cls: days <= 7
      ? 'bg-amber-50/60 text-amber-700 ring-amber-200/70 dark:bg-amber-500/5 dark:text-amber-400 dark:ring-amber-500/15'
      : 'bg-gray-50 text-gray-500 ring-gray-200 dark:bg-white/5 dark:text-gray-400 dark:ring-white/10',
  }
}

interface Props {
  task: Task
  overlay?: boolean
  accentColor?: string | null
  onDelete?: (id: number) => void
  onEdit?: (updated: Task) => void
}

export default function TaskCard({ task: initialTask, overlay = false, accentColor, onDelete, onEdit }: Props) {
  const [task, setTask] = useState(initialTask)
  const [editing, setEditing] = useState(false)
  const canEdit = useCanEdit()
  const assignee = useMember(task.assigned_to)
  const { t, i18n } = useTranslation()

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { type: 'task', task },
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  }

  const handleSave = (updated: Task) => {
    setTask(updated)
    onEdit?.(updated)
  }

  const priority = priorityStyles[task.priority]

  return (
    <>
      <div
        ref={setNodeRef}
        style={style}
        {...attributes}
        className={`group relative overflow-hidden rounded-xl border border-gray-200/80 bg-white p-3 pl-4 shadow-card transition-all select-none hover:border-gray-300 hover:shadow-elevated dark:border-white/[0.07] dark:bg-gray-900 dark:hover:border-white/15 ${
          overlay ? 'rotate-2 cursor-grabbing shadow-elevated ring-2 ring-indigo-500/40' : ''
        }`}
      >
        {/* Column colour strip */}
        <span className="absolute inset-y-0 left-0 w-1" style={{ background: accentColor ?? 'transparent' }} />

        {!overlay && (
          <div
            {...listeners}
            className="absolute inset-y-0 left-1 flex w-4 cursor-grab items-center justify-center text-gray-300 opacity-60 transition-opacity active:cursor-grabbing sm:opacity-0 sm:group-hover:opacity-100 dark:text-gray-600"
            title={t('kanban_column.drag_handle')}
          >
            <IconGrip size={12} />
          </div>
        )}

        {!overlay && canEdit && (
          <div className="absolute top-2 right-2 flex gap-0.5 rounded-lg bg-white/90 opacity-100 backdrop-blur transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 dark:bg-gray-900/90">
            {onEdit && (
              <button onClick={() => setEditing(true)} className="icon-btn-sm !h-6 !w-6 hover:!text-indigo-600 dark:hover:!text-indigo-400" title={t('kanban_column.edit_task')} aria-label={t('kanban_column.edit_task')}>
                <IconPencil size={12} />
              </button>
            )}
            {onDelete && (
              <button onClick={() => onDelete(task.id)} className="icon-btn-sm !h-6 !w-6 hover:!text-red-600 dark:hover:!text-red-400" title={t('kanban_column.delete_task')} aria-label={t('kanban_column.delete_task')}>
                <IconTrash size={12} />
              </button>
            )}
          </div>
        )}

        <div className="pl-2">
          <p className="pr-12 text-sm leading-snug font-medium text-gray-900 dark:text-gray-100">{task.title}</p>
          {task.description && (
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-gray-500 dark:text-gray-400">{task.description}</p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className={`inline-flex items-center gap-1.5 rounded-md bg-gray-50 px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-gray-200 ring-inset dark:bg-white/5 dark:ring-white/10 ${priority.text}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${priority.dot}`} />
              {t(`priority.${task.priority}`)}
            </span>
            {task.due_date && (() => {
              const { label, cls } = dueDateBadge(task.due_date, t, i18n.language)
              return (
                <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-inset ${cls}`} title={task.due_date}>
                  <IconCalendar size={11} />
                  {label}
                </span>
              )
            })()}
            <span className="ml-auto flex items-center gap-2">
              {task.estimated_hours != null && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-gray-400 tabular-nums">
                  <IconClock size={11} />
                  {task.estimated_hours}h
                </span>
              )}
              {assignee && (
                <span title={t('task.assigned_to', { name: assignee.full_name })}>
                  <UserAvatar name={assignee.full_name} avatarUrl={assignee.avatar_url} className="h-5 w-5 text-[9px]" />
                </span>
              )}
            </span>
          </div>
        </div>
      </div>

      {editing && (
        <TaskEditModal task={task} onSave={handleSave} onClose={() => setEditing(false)} />
      )}
    </>
  )
}
