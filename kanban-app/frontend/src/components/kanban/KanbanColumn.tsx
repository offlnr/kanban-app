import { useState, useRef, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import type { KanbanColumn as Col, Task, WorkPackage, TaskPriority } from '../../types'
import TaskCard from './TaskCard'
import AssigneeSelect from '../AssigneeSelect'
import { kanbanColumnsService } from '../../services/kanbanColumns.service'
import { colId, type NewTaskPayload } from './kanban.utils'
import { useCanEdit } from '../../contexts/ProjectRoleContext'
import { IconChevronLeft, IconChevronRight, IconPlus, IconTrash, IconX } from '../icons'


const COLORS = [
  { value: null,      bg: '#e5e7eb', label: 'Sin color' },
  { value: '#6366f1', bg: '#6366f1', label: 'Índigo' },
  { value: '#3b82f6', bg: '#3b82f6', label: 'Azul' },
  { value: '#14b8a6', bg: '#14b8a6', label: 'Teal' },
  { value: '#10b981', bg: '#10b981', label: 'Verde' },
  { value: '#f59e0b', bg: '#f59e0b', label: 'Amarillo' },
  { value: '#f97316', bg: '#f97316', label: 'Naranja' },
  { value: '#ef4444', bg: '#ef4444', label: 'Rojo' },
  { value: '#ec4899', bg: '#ec4899', label: 'Rosa' },
  { value: '#8b5cf6', bg: '#8b5cf6', label: 'Violeta' },
]

interface Props {
  column: Col
  tasks: Task[]
  workPackages: WorkPackage[]
  onAddTask: (columnId: number, payload: NewTaskPayload) => Promise<void>
  onDeleteTask: (taskId: number) => void
  onDeleteColumn: (columnId: number) => void
  onEditTask: (updated: Task) => void
  onRenameColumn: (columnId: number, name: string) => void
  onColorChange: (columnId: number, color: string | null) => void
  onMoveLeft?: () => void
  onMoveRight?: () => void
}

export default function KanbanColumn({
  column, tasks, workPackages,
  onAddTask, onDeleteTask, onDeleteColumn, onEditTask, onRenameColumn, onColorChange,
  onMoveLeft, onMoveRight,
}: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: colId(column.id), data: { type: 'column', columnId: column.id } })
  const canEdit = useCanEdit()
  const { t } = useTranslation()
  const [adding, setAdding] = useState(false)
  const [title, setTitle] = useState('')
  const [wpId, setWpId] = useState<number | ''>('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState<TaskPriority>('medium')
  const [hours, setHours] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [assignedTo, setAssignedTo] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [editingName, setEditingName] = useState(false)
  const [nameValue, setNameValue] = useState(column.name)
  const [showColorPicker, setShowColorPicker] = useState(false)
  const nameInputRef = useRef<HTMLInputElement>(null)
  const colorPickerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (colorPickerRef.current && !colorPickerRef.current.contains(e.target as Node)) {
        setShowColorPicker(false)
      }
    }
    if (showColorPicker) document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [showColorPicker])

  const resetForm = () => {
    setTitle('')
    setWpId('')
    setDescription('')
    setPriority('medium')
    setHours('')
    setDueDate('')
    setAssignedTo(null)
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !wpId) return
    setSaving(true)
    try {
      await onAddTask(column.id, {
        title: title.trim(),
        workPackageId: wpId as number,
        description: description.trim() || undefined,
        priority,
        estimated_hours: hours ? parseFloat(hours) : undefined,
        due_date: dueDate || undefined,
        assignedTo: assignedTo ?? undefined,
      })
      resetForm()
      setAdding(false)
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteColumn = () => {
    onDeleteColumn(column.id)
  }

  const startEditName = () => {
    setEditingName(true)
    setNameValue(column.name)
    setTimeout(() => nameInputRef.current?.select(), 0)
  }

  const saveColumnName = async () => {
    const trimmed = nameValue.trim()
    setEditingName(false)
    if (!trimmed || trimmed === column.name) return
    await kanbanColumnsService.update(column.id, { name: trimmed })
    onRenameColumn(column.id, trimmed)
  }

  const handleNameKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') saveColumnName()
    if (e.key === 'Escape') setEditingName(false)
  }

  const handleColorSelect = async (color: string | null) => {
    setShowColorPicker(false)
    await kanbanColumnsService.update(column.id, { color })
    onColorChange(column.id, color)
  }

  const accentColor = column.color ?? null

  const inputCls = "input !rounded-lg !px-2.5 !py-1.5"

  return (
    <div className="flex max-h-full w-72 shrink-0 flex-col rounded-2xl border border-gray-200/70 bg-gray-100/70 dark:border-white/[0.06] dark:bg-white/[0.03]">
      {/* Column header */}
      <div className="group flex items-center justify-between gap-2 px-3 pt-3 pb-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full ring-4 ring-white/60 dark:ring-white/5"
            style={{ background: accentColor ?? 'var(--color-gray-400)' }}
          />
          {editingName && canEdit ? (
            <input
              ref={nameInputRef}
              value={nameValue}
              onChange={(e) => setNameValue(e.target.value)}
              onBlur={saveColumnName}
              onKeyDown={handleNameKeyDown}
              className="input !rounded-md !px-2 !py-0.5 font-semibold"
            />
          ) : (
            <h3
              onClick={canEdit ? startEditName : undefined}
              className={`truncate text-sm font-semibold tracking-tight text-gray-800 dark:text-gray-100 ${canEdit ? 'cursor-text' : ''}`}
              title={canEdit ? t('kanban_board.rename_column') : undefined}
            >
              {column.name}
            </h3>
          )}
          <span className="shrink-0 rounded-md bg-white px-1.5 py-0.5 text-[11px] font-semibold text-gray-500 tabular-nums shadow-card dark:bg-white/5 dark:text-gray-400">
            {tasks.length}
          </span>
        </div>

        {canEdit && (
          <div className="flex shrink-0 items-center opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
            {onMoveLeft && (
              <button onClick={onMoveLeft} className="icon-btn-sm" title={t('kanban_board.move_left')} aria-label={t('kanban_board.move_left')}>
                <IconChevronLeft size={14} />
              </button>
            )}
            {onMoveRight && (
              <button onClick={onMoveRight} className="icon-btn-sm" title={t('kanban_board.move_right')} aria-label={t('kanban_board.move_right')}>
                <IconChevronRight size={14} />
              </button>
            )}
            <div className="relative" ref={colorPickerRef}>
              <button
                onClick={() => setShowColorPicker((v) => !v)}
                className="icon-btn-sm"
                title={t('kanban_board.column_color')}
                aria-label={t('kanban_board.column_color')}
              >
                <span className="h-3 w-3 rounded-full ring-1 ring-black/10 dark:ring-white/20" style={{ background: accentColor ?? 'var(--color-gray-300)' }} />
              </button>

              {showColorPicker && (
                <div className="card absolute top-8 right-0 z-20 grid w-40 animate-scale-in grid-cols-5 gap-1.5 p-2.5 shadow-elevated">
                  {COLORS.map((c) => (
                    <button
                      key={String(c.value)}
                      onClick={() => handleColorSelect(c.value)}
                      title={c.label}
                      className={`h-6 w-6 rounded-full transition-transform hover:scale-110 ${
                        column.color === c.value ? 'ring-2 ring-gray-900 ring-offset-2 dark:ring-white dark:ring-offset-gray-900' : ''
                      }`}
                      style={{ background: c.bg }}
                    />
                  ))}
                </div>
              )}
            </div>
            <button
              onClick={handleDeleteColumn}
              className="icon-btn-sm hover:!bg-red-50 hover:!text-red-600 dark:hover:!bg-red-500/10 dark:hover:!text-red-400"
              title={t('kanban_board.delete_column')}
              aria-label={t('kanban_board.delete_column')}
            >
              <IconTrash size={13} />
            </button>
          </div>
        )}
      </div>

      {/* Drop zone */}
      <div
        ref={setNodeRef}
        className={`mx-1.5 mb-1.5 min-h-32 flex-1 overflow-y-auto rounded-xl p-1.5 transition-colors ${
          isOver ? 'bg-indigo-500/[0.07] ring-2 ring-indigo-400/50 ring-inset' : ''
        }`}
      >
        <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-2">
            {tasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                accentColor={accentColor}
                onDelete={onDeleteTask}
                onEdit={onEditTask}
              />
            ))}
          </div>
        </SortableContext>

        {adding ? (
          <form onSubmit={handleAdd} className="card mt-2 animate-scale-in space-y-2 p-3 shadow-elevated">
            {workPackages.length === 0 ? (
              <p className="text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-lg px-2 py-2"
                dangerouslySetInnerHTML={{ __html: t('kanban_column.no_wp_msg') }}
              />
            ) : (
              <>
                <input
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t('kanban_column.task_title')}
                  className={inputCls}
                  required
                />
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t('kanban_column.description')}
                  rows={2}
                  className={`${inputCls} resize-none`}
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    className={inputCls}
                  >
                    <option value="low">{t('priority.low')}</option>
                    <option value="medium">{t('priority.medium')}</option>
                    <option value="high">{t('priority.high')}</option>
                    <option value="critical">{t('priority.critical')}</option>
                  </select>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                    placeholder={t('kanban_column.hours')}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">{t('kanban_column.due_date')}</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <AssigneeSelect value={assignedTo} onChange={setAssignedTo} className={inputCls} />
                <select
                  value={wpId}
                  onChange={(e) => setWpId(Number(e.target.value))}
                  className={inputCls}
                  required
                >
                  <option value="">{t('kanban_column.work_package')}</option>
                  {workPackages.map((wp) => (
                    <option key={wp.id} value={wp.id}>{wp.name}</option>
                  ))}
                </select>
              </>
            )}
            <div className="flex gap-1 pt-1">
              <button
                type="submit"
                disabled={saving || workPackages.length === 0}
                className="flex-1 bg-gradient-to-b from-indigo-500 to-indigo-600 text-white shadow-glow text-xs font-medium rounded-lg py-2 hover:to-violet-600 disabled:opacity-50 transition-colors"
              >
                {saving ? t('common.adding') : t('kanban_column.add_task_btn')}
              </button>
              <button
                type="button"
                onClick={() => { resetForm(); setAdding(false) }}
                className="text-xs text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 px-2"
                aria-label={t('common.cancel')}
              >
                <IconX size={14} />
              </button>
            </div>
          </form>
        ) : canEdit ? (
          <button
            onClick={() => setAdding(true)}
            className="mt-1.5 flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-sm font-medium text-gray-500 transition-colors hover:bg-white hover:text-gray-900 hover:shadow-card dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-white"
          >
            <IconPlus size={14} /> {t('kanban_column.add_task')}
          </button>
        ) : null}
      </div>
    </div>
  )
}
