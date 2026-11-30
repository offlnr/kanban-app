import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { IconX } from './icons'
import AssigneeSelect from './AssigneeSelect'
import type { Task, TaskPriority } from '../types'
import { tasksService } from '../services/tasks.service'
import { useToast } from '../contexts/ToastContext'

interface Props {
  task: Task
  onSave: (updated: Task) => void
  onClose: () => void
}

export default function TaskEditModal({ task, onSave, onClose }: Props) {
  const { t } = useTranslation()
  const toast = useToast()
  const [title, setTitle] = useState(task.title)
  const [description, setDescription] = useState(task.description ?? '')
  const [priority, setPriority] = useState<TaskPriority>(task.priority)
  const [hours, setHours] = useState(task.estimated_hours?.toString() ?? '')
  const [dueDate, setDueDate] = useState(task.due_date ?? '')
  const [assignedTo, setAssignedTo] = useState<number | null>(task.assigned_to)
  const [saving, setSaving] = useState(false)

  const PRIORITIES: { value: TaskPriority; label: string }[] = [
    { value: 'low',      label: t('priority.low') },
    { value: 'medium',   label: t('priority.medium') },
    { value: 'high',     label: t('priority.high') },
    { value: 'critical', label: t('priority.critical') },
  ]

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    setSaving(true)
    try {
      const updated = await tasksService.update(task.id, {
        title: title.trim(),
        description: description.trim() || undefined,
        priority,
        estimated_hours: hours ? parseFloat(hours) : undefined,
        due_date: dueDate || null,
        assigned_to: assignedTo,
      })
      onSave(updated)
      onClose()
      toast.success(t('task_edit.success'))
    } finally {
      setSaving(false)
    }
  }

  const inputCls = "input"

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-950/40 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-elevated border border-gray-200/80 dark:border-white/10 animate-scale-in w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-semibold text-gray-900 dark:text-gray-100">{t('task_edit.title')}</h2>
          <button onClick={onClose} className="icon-btn-sm" aria-label="Close"><IconX size={16} /></button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">{t('task_edit.field_title')}</label>
            <input
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={inputCls}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">{t('task_edit.field_description')}</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className={`${inputCls} resize-none`}
              placeholder={t('task_edit.desc_placeholder')}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">{t('task_edit.field_priority')}</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className={inputCls}
              >
                {PRIORITIES.map((p) => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">{t('task_edit.field_hours')}</label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                className={inputCls}
                placeholder={t('task_edit.hours_placeholder')}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">{t('task.assignee')}</label>
              <AssigneeSelect value={assignedTo} onChange={setAssignedTo} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">{t('task_edit.field_due_date')}</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 bg-gradient-to-b from-indigo-500 to-indigo-600 hover:to-violet-600 shadow-glow disabled:opacity-50 text-white font-medium rounded-lg py-2 text-sm transition-colors"
            >
              {saving ? t('common.saving') : t('task_edit.save_btn')}
            </button>
            <button type="button" onClick={onClose} className="px-4 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200">
              {t('common.cancel')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
