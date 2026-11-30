import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { IconX } from '../components/icons'
import ProjectHeader from '../components/ProjectHeader'
import { projectsService } from '../services/projects.service'
import { usersService } from '../services/users.service'
import { useToast } from '../contexts/ToastContext'
import { useConfirm } from '../contexts/ConfirmContext'
import PageLoader from '../components/PageLoader'
import type { ProjectMembersData, MemberWithUser, MemberRole, User } from '../types'

const ROLE_LABELS_KEYS: Record<string, string> = {
  owner: 'members.role_owner',
  editor: 'members.role_editor',
  viewer: 'members.role_viewer',
}

const ROLE_STYLES: Record<string, string> = {
  owner: 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300',
  editor: 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300',
  viewer: 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300',
}

function Avatar({ name, avatarUrl }: { name: string; avatarUrl?: string | null }) {
  const initials = name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        className="w-9 h-9 rounded-full object-cover border border-gray-200 dark:border-white/10 shrink-0"
      />
    )
  }
  return (
    <div className="w-9 h-9 rounded-full bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 flex items-center justify-center text-sm font-semibold shrink-0">
      {initials}
    </div>
  )
}

export default function MembersPage() {
  const { id } = useParams<{ id: string }>()
  const projectId = Number(id)
  const navigate = useNavigate()
  const { t } = useTranslation()
  const toast = useToast()
  const confirm = useConfirm()

  const [data, setData] = useState<ProjectMembersData | null>(null)
  const [loading, setLoading] = useState(true)

  const [searchEmail, setSearchEmail] = useState('')
  const [searchResult, setSearchResult] = useState<User | null>(null)
  const [searchError, setSearchError] = useState('')
  const [searching, setSearching] = useState(false)
  const [selectedRole, setSelectedRole] = useState<MemberRole>('editor')
  const [adding, setAdding] = useState(false)

  const isOwner = data?.current_user_role === 'owner'

  useEffect(() => {
    Promise.all([
      projectsService.getMembers(projectId),
      projectsService.get(projectId),
    ])
      .then(([membersData, proj]) => {
        setData(membersData)
        document.title = `${proj.name} | KanbanApp`
      })
      .catch(() => navigate('/dashboard'))
      .finally(() => setLoading(false))
    return () => { document.title = 'KanbanApp' }
  }, [projectId])

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault()
    setSearchError('')
    setSearchResult(null)
    setSearching(true)
    try {
      const user = await usersService.searchByEmail(searchEmail.trim())
      if (user.id === data?.owner.id) {
        setSearchError(t('members.error_is_owner'))
        return
      }
      if (data?.members.some((m) => m.user_id === user.id)) {
        setSearchError(t('members.error_already_member'))
        return
      }
      setSearchResult(user)
    } catch {
      setSearchError(t('members.error_not_found'))
    } finally {
      setSearching(false)
    }
  }

  const handleAdd = async () => {
    if (!searchResult) return
    setAdding(true)
    try {
      await projectsService.addMember(projectId, searchResult.id, selectedRole)
      const refreshed = await projectsService.getMembers(projectId)
      setData(refreshed)
      setSearchEmail('')
      setSearchResult(null)
      setSelectedRole('editor')
      toast.success(t('members.success_add', { name: searchResult.full_name, role: t(ROLE_LABELS_KEYS[selectedRole]).toLowerCase() }))
    } catch {
      toast.error(t('members.error_add'))
    } finally {
      setAdding(false)
    }
  }

  const handleRoleChange = async (member: MemberWithUser, role: MemberRole) => {
    try {
      await projectsService.updateMemberRole(projectId, member.user_id, role)
      setData((prev) =>
        prev
          ? { ...prev, members: prev.members.map((m) => m.user_id === member.user_id ? { ...m, role } : m) }
          : prev
      )
      toast.success(t('members.success_role'))
    } catch {
      toast.error(t('members.error_role'))
    }
  }

  const handleRemove = async (member: MemberWithUser) => {
    const ok = await confirm({
      title: t('members.remove_title'),
      message: t('members.remove_msg', { name: member.user.full_name }),
      danger: true,
      confirmLabel: t('members.remove_btn'),
    })
    if (!ok) return
    try {
      await projectsService.removeMember(projectId, member.user_id)
      setData((prev) =>
        prev ? { ...prev, members: prev.members.filter((m) => m.user_id !== member.user_id) } : prev
      )
      toast.success(t('members.success_role'))
    } catch {
      toast.error(t('members.error_remove'))
    }
  }

  if (loading) return <PageLoader />

  type MemberRow = { user: User; role: string; isOwner: boolean; member: MemberWithUser | undefined }
  const ROLE_ORDER: Record<string, number> = { owner: 0, editor: 1, viewer: 2 }
  const allMembers: MemberRow[] = data ? [
    { user: data.owner, role: 'owner', isOwner: true, member: undefined },
    ...data.members
      .slice()
      .sort((a, b) => (ROLE_ORDER[a.role] ?? 9) - (ROLE_ORDER[b.role] ?? 9))
      .map((m) => ({ user: m.user, role: m.role, isOwner: false, member: m })),
  ] : []

  const inputCls = "input !w-auto"

  return (
    <div className="app-bg min-h-screen flex flex-col">
      <ProjectHeader projectId={projectId} title={t('members.page_title')} active="members" />

      <main className="flex-1 max-w-2xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 space-y-6">

        {/* Add member — owner only */}
        {isOwner && (
          <div className="card p-5">
            <h2 className="font-semibold text-gray-900 dark:text-gray-100 mb-4">{t('members.add_title')}</h2>
            <form onSubmit={handleSearch} className="flex gap-2 mb-3">
              <input
                type="email"
                value={searchEmail}
                onChange={(e) => { setSearchEmail(e.target.value); setSearchResult(null); setSearchError('') }}
                placeholder={t('members.email_placeholder')}
                className={`flex-1 ${inputCls}`}
                required
              />
              <button
                type="submit"
                disabled={searching}
                className="bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 text-sm font-medium px-4 py-2 rounded-lg transition-colors disabled:opacity-50"
              >
                {searching ? '...' : t('members.search_btn')}
              </button>
            </form>

            {searchError && (
              <p className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-lg px-3 py-2 mb-3">{searchError}</p>
            )}

            {searchResult && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-700 rounded-xl px-4 py-3 gap-3">
                <div className="flex items-center gap-3">
                  <Avatar name={searchResult.full_name} avatarUrl={searchResult.avatar_url} />
                  <div>
                    <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{searchResult.full_name}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{searchResult.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={selectedRole}
                    onChange={(e) => setSelectedRole(e.target.value as MemberRole)}
                    className="text-sm border border-gray-300 dark:border-white/10 rounded-lg px-2 py-1.5 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="editor">Editor</option>
                    <option value="viewer">Visualizador</option>
                  </select>
                  <button
                    onClick={handleAdd}
                    disabled={adding}
                    className="bg-gradient-to-b from-indigo-500 to-indigo-600 hover:to-violet-600 shadow-glow text-white text-sm font-medium px-4 py-1.5 rounded-lg transition-colors disabled:opacity-50"
                  >
                    {adding ? '...' : t('members.add_btn')}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Members list */}
        <div className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 dark:border-white/10">
            <h2 className="font-semibold text-gray-900 dark:text-gray-100">
              {t('members.count_label')} <span className="text-gray-400 dark:text-gray-500 font-normal text-sm">({allMembers.length})</span>
            </h2>
          </div>

          <ul className="divide-y divide-gray-100 dark:divide-white/5">
            {allMembers.map(({ user, role, isOwner: memberIsOwner, member }) => (
              <li key={user.id} className="flex items-center justify-between px-5 py-3 hover:bg-gray-50 dark:hover:bg-white/5/50 transition-colors">
                <div className="flex items-center gap-3">
                  <Avatar name={user.full_name} avatarUrl={user.avatar_url} />
                  <div>
                    <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{user.full_name}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{user.email}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {isOwner && !memberIsOwner && member ? (
                    <select
                      value={role}
                      onChange={(e) => handleRoleChange(member, e.target.value as MemberRole)}
                      className={`text-xs font-medium px-2.5 py-1 rounded-full border border-transparent hover:border-gray-300 dark:hover:border-gray-600 cursor-pointer transition-colors ${ROLE_STYLES[role]} focus:outline-none focus:ring-2 focus:ring-indigo-500`}
                    >
                      <option value="editor">{t('members.role_editor')}</option>
                      <option value="viewer">{t('members.role_viewer')}</option>
                    </select>
                  ) : (
                    <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${ROLE_STYLES[role]}`}>
                      {t(ROLE_LABELS_KEYS[role])}
                    </span>
                  )}

                  {isOwner && !memberIsOwner && member && (
                    <button
                      onClick={() => handleRemove(member)}
                      className="text-gray-300 dark:text-gray-600 hover:text-red-500 dark:hover:text-red-400 transition-colors text-sm p-1 rounded"
                      title={t('members.remove_member_tip')}
                    >
                      <IconX size={13} />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Role legend — owner only */}
        {isOwner && <div className="bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-white/10 rounded-xl p-4">
          <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">{t('members.roles_legend')}</p>
          <div className="space-y-1.5 text-sm text-gray-600 dark:text-gray-300">
            <p><span className={`text-xs font-medium px-2 py-0.5 rounded-full mr-2 ${ROLE_STYLES.owner}`}>{t('members.role_owner')}</span>{t('members.owner_desc')}</p>
            <p><span className={`text-xs font-medium px-2 py-0.5 rounded-full mr-2 ${ROLE_STYLES.editor}`}>{t('members.role_editor')}</span>{t('members.editor_desc')}</p>
            <p><span className={`text-xs font-medium px-2 py-0.5 rounded-full mr-2 ${ROLE_STYLES.viewer}`}>{t('members.role_viewer')}</span>{t('members.viewer_desc')}</p>
          </div>
        </div>}
      </main>
    </div>
  )
}
