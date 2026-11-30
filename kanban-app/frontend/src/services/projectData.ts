import { projectsService } from './projects.service'
import { kanbanColumnsService } from './kanbanColumns.service'
import { tasksService } from './tasks.service'
import { phasesService } from './phases.service'
import { workPackagesService } from './workPackages.service'
import type { KanbanColumn, Phase, Project, ProjectMembersData, Task, WorkPackage } from '../types'

export interface ProjectData {
  project: Project
  columns: KanbanColumn[]
  tasks: Task[]
  phases: Phase[]
  workPackages: WorkPackage[]
  members: ProjectMembersData
}

// A prefetched result is only reused shortly after it was requested, so pages never show stale data
const PREFETCH_TTL_MS = 10_000

const prefetched = new Map<number, { promise: Promise<ProjectData>; at: number }>()

async function fetchProjectData(projectId: number): Promise<ProjectData> {
  // Everything a project page needs, in one parallel round trip
  const [project, columns, tasks, phases, workPackages, members] = await Promise.all([
    projectsService.get(projectId),
    kanbanColumnsService.list(projectId),
    tasksService.listByProject(projectId),
    phasesService.list(projectId),
    workPackagesService.listByProject(projectId),
    projectsService.getMembers(projectId),
  ])
  return { project, columns, tasks, phases, workPackages, members }
}

/** Start loading a project before its page code has arrived (app start, hover on a project card). */
export function prefetchProjectData(projectId: number) {
  const entry = prefetched.get(projectId)
  if (entry && Date.now() - entry.at < PREFETCH_TTL_MS) return
  const promise = fetchProjectData(projectId)
  promise.catch(() => prefetched.delete(projectId))
  prefetched.set(projectId, { promise, at: Date.now() })
}

/** Data for a project page: takes a fresh prefetch if there is one, otherwise fetches now. */
export function loadProjectData(projectId: number): Promise<ProjectData> {
  const entry = prefetched.get(projectId)
  prefetched.delete(projectId)
  if (entry && Date.now() - entry.at < PREFETCH_TTL_MS) return entry.promise
  return fetchProjectData(projectId)
}
