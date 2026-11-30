import os

# Must be set before the app (and its settings) are imported
os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite://")
os.environ.setdefault("SECRET_KEY", "test-secret")

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.pool import StaticPool

from app.main import app
from app.database import Base, get_db
from app.core.rate_limit import login_limiter, register_limiter


@pytest.fixture
async def client():
    engine = create_async_engine(
        "sqlite+aiosqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    session_factory = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async def override_get_db():
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    login_limiter._hits.clear()
    register_limiter._hits.clear()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c
    app.dependency_overrides.clear()
    await engine.dispose()


async def make_user(client: AsyncClient, email: str) -> dict:
    """Register a user and return their auth headers plus id."""
    r = await client.post("/auth/register", json={"email": email, "password": "password123", "full_name": email.split("@")[0]})
    assert r.status_code == 201, r.text
    user_id = r.json()["id"]
    r = await client.post("/auth/login", data={"username": email, "password": "password123"})
    assert r.status_code == 200, r.text
    return {"id": user_id, "headers": {"Authorization": f"Bearer {r.json()['access_token']}"}}


async def make_project(client: AsyncClient, headers: dict, name: str = "P") -> dict:
    """Create a project with one column, one phase and one work package."""
    project = (await client.post("/projects/", json={"name": name}, headers=headers)).json()
    column = (await client.post(f"/projects/{project['id']}/columns", json={"name": "Todo"}, headers=headers)).json()
    phase = (await client.post(f"/projects/{project['id']}/phases", json={"name": "F1"}, headers=headers)).json()
    wp = (await client.post(f"/phases/{phase['id']}/work-packages", json={"name": "WP1"}, headers=headers)).json()
    return {"id": project["id"], "column_id": column["id"], "wp_id": wp["id"]}
