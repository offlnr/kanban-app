import { createContext, useContext } from 'react'
import type { User } from '../types'

// Everyone who can be assigned a task in the current project (owner first)
const ProjectMembersContext = createContext<User[]>([])

export const ProjectMembersProvider = ProjectMembersContext.Provider

export const useProjectMembers = () => useContext(ProjectMembersContext)

export const useMember = (userId: number | null | undefined) => {
  const members = useProjectMembers()
  return userId == null ? undefined : members.find((m) => m.id === userId)
}
