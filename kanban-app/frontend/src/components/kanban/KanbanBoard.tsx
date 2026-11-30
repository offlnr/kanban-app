import { useState, useRef, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  closestCenter,
  type DragStartEvent,
  type DragOverEvent,
  type DragEndEvent,
} from '@dnd-kit/core'
import type { KanbanColumn as Col, Task, WorkPackage } from '../../types'
import { arrayMove } from '@dnd-kit/sortable'
import { parseColId, isColId, sortTasks, type NewTaskPayload } from './kanban.utils'
import KanbanColumn from './KanbanColumn'
import TaskCard from './TaskCard'
import { tasksService } from '../../services/tasks.service'
import { kanbanColumnsService } from '../../services/kanbanColumns.service'
import { useToast } from '../../contexts/ToastContext'
import { useCanEdit } from '../../contexts/ProjectRoleContext'
import { IconPlus, IconX } from '../icons'


interface Props {
  columns: Col[]
  tasks: Task[]
  workPackages: WorkPackage[]
  onTasksChange: (tasks: Task[]) => void
  onColumnsChange: (columns: Col[]) => void
  onAddColumn: (name: string) => Promise<void>
  onAddTask: (columnId: number, payload: NewTaskPayload) => Promise<void>
  onDeleteTask: (taskId: number) => void
  onDeleteColumn: (columnId: number) => void
  onColorChange: (columnId: number, color: string | null) => void
  taskFilter?: (task: Task) => boolean
}

type MoveDirection = 'left' | 'right'

export default function KanbanBoard({
  columns, tasks, workPackages,
  onTasksChange, onColumnsChange,
  onAddColumn, onAddTask,
  onDeleteTask, onDeleteColumn, onColorChange,
  taskFilter,
}: Props) {
  const toast = useToast()
  const canEdit = useCanEdit()
  const { t } = useTranslation()
  const [activeTask, setActiveTask] = useState<Task | null>(null)
  const [addingCol, setAddingCol] = useState(false)
  const [colName, setColName] = useState('')

  const originalColumnId = useRef<number | null>(null)
  // Board state before the drag started, restored on cancel or failed save
  const snapshot = useRef<Task[] | null>(null)
  const tasksRef = useRef(tasks)
  tasksRef.current = tasks

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } })
  )

  const getTargetColumn = useCallback((over: DragOverEvent['over']): number | null => {
    if (!over) return null
    const overId = String(over.id)
    if (isColId(overId)) return parseColId(overId)
    const overTask = tasksRef.current.find((t) => t.id === Number(over.id))
    return overTask?.column_id ?? null
  }, [])

  const handleDragStart = ({ active }: DragStartEvent) => {
    const task = tasksRef.current.find((t) => t.id === active.id)
    if (!task) return
    setActiveTask(task)
    originalColumnId.current = task.column_id
    snapshot.current = tasksRef.current
  }

  const handleDragOver = ({ active, over }: DragOverEvent) => {
    const targetColId = getTargetColumn(over)
    if (targetColId === null) return

    const dragged = tasksRef.current.find((t) => t.id === active.id)
    if (!dragged || dragged.column_id === targetColId) return

    onTasksChange(
      tasksRef.current.map((t) =>
        t.id === dragged.id ? { ...t, column_id: targetColId } : t
      )
    )
  }

  const handleDragEnd = async ({ active, over }: DragEndEvent) => {
    const dragged = tasksRef.current.find((t) => t.id === active.id)
    const before = snapshot.current
    const startColumn = originalColumnId.current
    setActiveTask(null)
    originalColumnId.current = null
    snapshot.current = null
    if (!dragged || !before || startColumn === null) return

    // Dropped outside any column: put everything back
    if (!over) {
      onTasksChange(before)
      return
    }

    const columnId = dragged.column_id
    const columnTasks = tasksRef.current.filter((t) => t.column_id === columnId).sort(sortTasks)
    const oldIndex = columnTasks.findIndex((t) => t.id === dragged.id)
    let newIndex = oldIndex
    if (!isColId(String(over.id)) && Number(over.id) !== dragged.id) {
      const overIndex = columnTasks.findIndex((t) => t.id === Number(over.id))
      if (overIndex !== -1) newIndex = overIndex
    }
    if (newIndex === oldIndex && columnId === startColumn) return

    const reordered = arrayMove(columnTasks, oldIndex, newIndex)
    const position = new Map(reordered.map((t, i) => [t.id, i]))
    onTasksChange(
      tasksRef.current.map((t) => (position.has(t.id) ? { ...t, column_id: columnId, order: position.get(t.id)! } : t))
    )

    try {
      await tasksService.reorderColumn(columnId, reordered.map((t) => t.id))
    } catch {
      onTasksChange(before)
      toast.error(t('project.task_move_error'))
    }
  }

  const handleDragCancel = () => {
    setActiveTask(null)
    if (snapshot.current) onTasksChange(snapshot.current)
    originalColumnId.current = null
    snapshot.current = null
  }

  const handleEditTask = (updated: Task) => {
    onTasksChange(tasksRef.current.map((t) => (t.id === updated.id ? updated : t)))
  }

  const handleMoveColumn = async (columnId: number, direction: MoveDirection) => {
    const sorted = [...columns].sort((a, b) => a.order - b.order)
    const idx = sorted.findIndex((c) => c.id === columnId)
    const swapIdx = direction === 'left' ? idx - 1 : idx + 1
    if (swapIdx < 0 || swapIdx >= sorted.length) return

    const col = sorted[idx]
    const neighbor = sorted[swapIdx]
    const prevColumns = columns

    onColumnsChange(
      columns.map((c) => {
        if (c.id === col.id) return { ...c, order: neighbor.order }
        if (c.id === neighbor.id) return { ...c, order: col.order }
        return c
      })
    )

    try {
      await Promise.all([
        kanbanColumnsService.update(col.id, { order: neighbor.order }),
        kanbanColumnsService.update(neighbor.id, { order: col.order }),
      ])
    } catch {
      onColumnsChange(prevColumns)
      toast.error(t('project.col_move_error'))
    }
  }

  const handleRenameColumn = (columnId: number, name: string) => {
    onColumnsChange(columns.map((c) => (c.id === columnId ? { ...c, name } : c)))
  }

  const handleAddColumn = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!colName.trim()) return
    await onAddColumn(colName.trim())
    setColName('')
    setAddingCol(false)
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <div className="flex h-full items-start gap-4 overflow-x-auto pb-4">
        {columns
          .slice()
          .sort((a, b) => a.order - b.order)
          .map((col, idx, sorted) => (
            <KanbanColumn
              key={col.id}
              column={col}
              tasks={tasks
                .filter((t) => t.column_id === col.id && (!taskFilter || taskFilter(t)))
                .sort(sortTasks)}
              workPackages={workPackages}
              onAddTask={onAddTask}
              onDeleteTask={onDeleteTask}
              onDeleteColumn={onDeleteColumn}
              onEditTask={handleEditTask}
              onRenameColumn={handleRenameColumn}
              onColorChange={onColorChange}
              onMoveLeft={idx > 0 ? () => handleMoveColumn(col.id, 'left') : undefined}
              onMoveRight={idx < sorted.length - 1 ? () => handleMoveColumn(col.id, 'right') : undefined}
            />
          ))}

        {canEdit && (
          <div className="w-72 shrink-0">
            {addingCol ? (
              <form onSubmit={handleAddColumn} className="card animate-scale-in space-y-2 p-3">
                <input
                  autoFocus
                  value={colName}
                  onChange={(e) => setColName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Escape' && setAddingCol(false)}
                  placeholder={t('kanban_board.column_name_placeholder')}
                  className="input !rounded-lg !px-2.5 !py-1.5"
                  required
                />
                <div className="flex gap-1">
                  <button type="submit" className="btn-primary flex-1 !rounded-lg !py-1.5 text-xs">
                    {t('kanban_board.add_btn')}
                  </button>
                  <button type="button" onClick={() => setAddingCol(false)} className="icon-btn-sm !h-8 !w-8" aria-label={t('common.cancel')}>
                    <IconX size={14} />
                  </button>
                </div>
              </form>
            ) : (
              <button
                onClick={() => setAddingCol(true)}
                className="flex w-full items-center gap-2 rounded-2xl border-2 border-dashed border-gray-200 px-4 py-3 text-left text-sm font-medium text-gray-500 transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-600 dark:border-white/10 dark:text-gray-400 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/5 dark:hover:text-indigo-400"
              >
                <IconPlus size={16} /> {t('kanban_board.add_column')}
              </button>
            )}
          </div>
        )}
      </div>

      <DragOverlay dropAnimation={{ duration: 150, easing: 'ease' }}>
        {activeTask && <TaskCard task={activeTask} overlay />}
      </DragOverlay>
    </DndContext>
  )
}
