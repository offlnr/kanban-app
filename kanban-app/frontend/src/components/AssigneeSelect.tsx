import { useTranslation } from 'react-i18next'
import { useProjectMembers } from '../contexts/ProjectMembersContext'

interface Props {
  value: number | null
  onChange: (userId: number | null) => void
  className?: string
}

export default function AssigneeSelect({ value, onChange, className = 'input' }: Props) {
  const { t } = useTranslation()
  const members = useProjectMembers()

  return (
    <select
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
      className={className}
      aria-label={t('task.assignee')}
    >
      <option value="">{t('task.unassigned')}</option>
      {members.map((m) => (
        <option key={m.id} value={m.id}>{m.full_name}</option>
      ))}
    </select>
  )
}
