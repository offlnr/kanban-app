from tests.conftest import make_user, make_project


async def test_task_cannot_be_moved_to_another_projects_column(client):
    alice = await make_user(client, "alice@example.com")
    bob = await make_user(client, "bob@example.com")
    a = await make_project(client, alice["headers"], "A")
    b = await make_project(client, bob["headers"], "B")

    task = (await client.post("/tasks", json={"column_id": a["column_id"], "work_package_id": a["wp_id"], "title": "T"}, headers=alice["headers"])).json()

    r = await client.patch(f"/tasks/{task['id']}", json={"column_id": b["column_id"]}, headers=alice["headers"])
    assert r.status_code == 400
    r = await client.get(f"/projects/{b['id']}/tasks", headers=bob["headers"])
    assert r.json() == []


async def test_task_can_move_within_its_project(client):
    alice = await make_user(client, "alice@example.com")
    a = await make_project(client, alice["headers"])
    done = (await client.post(f"/projects/{a['id']}/columns", json={"name": "Done"}, headers=alice["headers"])).json()
    task = (await client.post("/tasks", json={"column_id": a["column_id"], "work_package_id": a["wp_id"], "title": "T"}, headers=alice["headers"])).json()

    r = await client.patch(f"/tasks/{task['id']}", json={"column_id": done["id"]}, headers=alice["headers"])
    assert r.status_code == 200
    assert r.json()["column_id"] == done["id"]


async def test_task_create_rejects_foreign_work_package(client):
    alice = await make_user(client, "alice@example.com")
    bob = await make_user(client, "bob@example.com")
    a = await make_project(client, alice["headers"], "A")
    b = await make_project(client, bob["headers"], "B")

    r = await client.post("/tasks", json={"column_id": a["column_id"], "work_package_id": b["wp_id"], "title": "T"}, headers=alice["headers"])
    assert r.status_code == 400


async def test_task_assignee_must_be_project_member(client):
    alice = await make_user(client, "alice@example.com")
    bob = await make_user(client, "bob@example.com")
    a = await make_project(client, alice["headers"])
    payload = {"column_id": a["column_id"], "work_package_id": a["wp_id"], "title": "T"}

    r = await client.post("/tasks", json={**payload, "assigned_to": bob["id"]}, headers=alice["headers"])
    assert r.status_code == 400

    await client.post(f"/projects/{a['id']}/members", json={"user_id": bob["id"], "role": "editor"}, headers=alice["headers"])
    r = await client.post("/tasks", json={**payload, "assigned_to": bob["id"]}, headers=alice["headers"])
    assert r.status_code == 201

    r = await client.post("/tasks", json={**payload, "assigned_to": alice["id"]}, headers=alice["headers"])
    assert r.status_code == 201


async def test_task_update_ignores_null_on_required_fields(client):
    alice = await make_user(client, "alice@example.com")
    a = await make_project(client, alice["headers"])
    task = (await client.post("/tasks", json={"column_id": a["column_id"], "work_package_id": a["wp_id"], "title": "T"}, headers=alice["headers"])).json()

    r = await client.patch(f"/tasks/{task['id']}", json={"title": None, "column_id": None}, headers=alice["headers"])
    assert r.status_code == 200
    assert r.json()["title"] == "T"


async def test_viewer_cannot_create_tasks(client):
    alice = await make_user(client, "alice@example.com")
    bob = await make_user(client, "bob@example.com")
    a = await make_project(client, alice["headers"])
    await client.post(f"/projects/{a['id']}/members", json={"user_id": bob["id"], "role": "viewer"}, headers=alice["headers"])

    r = await client.post("/tasks", json={"column_id": a["column_id"], "work_package_id": a["wp_id"], "title": "T"}, headers=bob["headers"])
    assert r.status_code == 403
