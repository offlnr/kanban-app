import type { Task, TaskPriority } from '../../types'

export const colId = (id: number) => `col-${id}`
export const parseColId = (id: string) => parseInt(id.replace('col-', ''), 10)
export const isColId = (id: string | number) => String(id).startsWith('col-')

export interface NewTaskPayload {
  title: string
  workPackageId: number
  description?: string
  priority: TaskPriority
  estimated_hours?: number
  due_date?: string
  assignedTo?: number
}

const PRIORITY_ORDER: Record<TaskPriority, number> = { critical: 0, high: 1, medium: 2, low: 3 }

// Manual order first; priority only breaks ties (e.g. tasks created before ordering existed)
export const sortTasks = (a: Task, b: Task) =>
  a.order - b.order || PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] || a.id - b.id
