"""add indexes on foreign key columns

Postgres does not index foreign keys automatically; every board load
filters tasks, columns, phases and work packages by these columns.

Revision ID: b7d2e9c4a1f0
Revises: f3c1a2b4d5e6
Create Date: 2026-11-30 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op


revision: str = 'b7d2e9c4a1f0'
down_revision: Union[str, Sequence[str], None] = 'f3c1a2b4d5e6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

INDEXES = [
    ('tasks', 'column_id'),
    ('tasks', 'work_package_id'),
    ('tasks', 'assigned_to'),
    ('kanban_columns', 'project_id'),
    ('phases', 'project_id'),
    ('work_packages', 'phase_id'),
    ('projects', 'owner_id'),
    ('project_members', 'user_id'),
]


def upgrade() -> None:
    for table, column in INDEXES:
        op.create_index(op.f(f'ix_{table}_{column}'), table, [column], unique=False)


def downgrade() -> None:
    for table, column in reversed(INDEXES):
        op.drop_index(op.f(f'ix_{table}_{column}'), table_name=table)
