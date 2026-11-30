from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.repositories.task_repository import TaskRepository
from app.repositories.kanban_column_repository import KanbanColumnRepository
from app.repositories.project_repository import ProjectRepository
from app.repositories.work_package_repository import WorkPackageRepository
from app.repositories.phase_repository import PhaseRepository
from app.models.task import Task
from app.models.project import MemberRole
from app.schemas.task import TaskCreate, TaskUpdate, TaskRead, ColumnTaskOrder


class TaskService:
    def __init__(self, db: AsyncSession):
        self.repo = TaskRepository(db)
        self.col_repo = KanbanColumnRepository(db)
        self.proj_repo = ProjectRepository(db)
        self.wp_repo = WorkPackageRepository(db)
        self.phase_repo = PhaseRepository(db)

    async def _require_project_access(self, project_id: int, user_id: int, write: bool = False) -> None:
        project = await self.proj_repo.get_by_id(project_id)
        if not project:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
        if project.owner_id == user_id:
            return
        member = await self.proj_repo.get_member(project_id, user_id)
        if not member:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
        if write and member.role == MemberRole.viewer:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")

    async def _get_or_404(self, task_id: int) -> Task:
        task = await self.repo.get_by_id(task_id)
        if not task:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
        return task

    async def _get_project_id_from_column(self, column_id: int) -> int:
        column = await self.col_repo.get_by_id(column_id)
        if not column:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Column not found")
        return column.project_id

    async def _require_work_package_in_project(self, work_package_id: int, project_id: int) -> None:
        wp = await self.wp_repo.get_by_id(work_package_id)
        phase = await self.phase_repo.get_by_id(wp.phase_id) if wp else None
        if not phase or phase.project_id != project_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Work package does not belong to this project")

    async def _require_assignee_in_project(self, assignee_id: int, project_id: int) -> None:
        project = await self.proj_repo.get_by_id(project_id)
        if project.owner_id == assignee_id:
            return
        if not await self.proj_repo.get_member(project_id, assignee_id):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Assignee is not a member of this project")

    async def create(self, user_id: int, data: TaskCreate) -> TaskRead:
        project_id = await self._get_project_id_from_column(data.column_id)
        await self._require_project_access(project_id, user_id, write=True)
        await self._require_work_package_in_project(data.work_package_id, project_id)
        if data.assigned_to is not None:
            await self._require_assignee_in_project(data.assigned_to, project_id)
        task = await self.repo.create(
            work_package_id=data.work_package_id,
            column_id=data.column_id,
            title=data.title,
            description=data.description,
            priority=data.priority,
            estimated_hours=data.estimated_hours,
            assigned_to=data.assigned_to,
            due_date=data.due_date,
            order=data.order,
        )
        return TaskRead.model_validate(task)

    async def list_by_project(self, project_id: int, user_id: int) -> list[TaskRead]:
        await self._require_project_access(project_id, user_id)
        tasks = await self.repo.get_by_project(project_id)
        return [TaskRead.model_validate(t) for t in tasks]

    async def update(self, task_id: int, user_id: int, data: TaskUpdate) -> TaskRead:
        task = await self._get_or_404(task_id)
        project_id = await self._get_project_id_from_column(task.column_id)
        await self._require_project_access(project_id, user_id, write=True)
        updates = data.model_dump(exclude_unset=True)
        for field in ("title", "priority", "column_id", "order"):
            if updates.get(field, ...) is None:
                updates.pop(field)
        # A task can only move between columns of its own project
        if updates.get("column_id") is not None and updates["column_id"] != task.column_id:
            target_project_id = await self._get_project_id_from_column(updates["column_id"])
            if target_project_id != project_id:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Column does not belong to this project")
        if updates.get("assigned_to") is not None:
            await self._require_assignee_in_project(updates["assigned_to"], project_id)
        task = await self.repo.update(task, **updates)
        return TaskRead.model_validate(task)

    async def delete(self, task_id: int, user_id: int) -> None:
        task = await self._get_or_404(task_id)
        project_id = await self._get_project_id_from_column(task.column_id)
        await self._require_project_access(project_id, user_id, write=True)
        await self.repo.delete(task)

    async def reorder_column(self, column_id: int, user_id: int, data: ColumnTaskOrder) -> list[TaskRead]:
        project_id = await self._get_project_id_from_column(column_id)
        await self._require_project_access(project_id, user_id, write=True)
        if len(set(data.task_ids)) != len(data.task_ids):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Duplicate task ids")
        tasks = {t.id: t for t in await self.repo.get_by_ids(data.task_ids)}
        if len(tasks) != len(data.task_ids):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
        # Every task must already live in this project (possibly in another column)
        column_projects: dict[int, int] = {}
        for task in tasks.values():
            if task.column_id not in column_projects:
                column_projects[task.column_id] = await self._get_project_id_from_column(task.column_id)
            if column_projects[task.column_id] != project_id:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Task does not belong to this project")
        ordered = await self.repo.set_column_order(column_id, [tasks[i] for i in data.task_ids])
        return [TaskRead.model_validate(t) for t in ordered]
