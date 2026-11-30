from tests.conftest import make_user, make_project


async def _task(client, headers, project, title):
    r = await client.post("/tasks", json={"column_id": project["column_id"], "work_package_id": project["wp_id"], "title": title}, headers=headers)
    return r.json()


async def test_reorder_persists_order_within_column(client):
    alice = await make_user(client, "alice@example.com")
    a = await make_project(client, alice["headers"])
    t1, t2, t3 = [await _task(client, alice["headers"], a, n) for n in ("one", "two", "three")]

    r = await client.put(f"/columns/{a['column_id']}/task-order", json={"task_ids": [t3["id"], t1["id"], t2["id"]]}, headers=alice["headers"])
    assert r.status_code == 200

    tasks = (await client.get(f"/projects/{a['id']}/tasks", headers=alice["headers"])).json()
    assert [t["title"] for t in sorted(tasks, key=lambda t: t["order"])] == ["three", "one", "two"]


async def test_reorder_can_move_task_between_columns(client):
    alice = await make_user(client, "alice@example.com")
    a = await make_project(client, alice["headers"])
    done = (await client.post(f"/projects/{a['id']}/columns", json={"name": "Done"}, headers=alice["headers"])).json()
    t1 = await _task(client, alice["headers"], a, "one")

    r = await client.put(f"/columns/{done['id']}/task-order", json={"task_ids": [t1["id"]]}, headers=alice["headers"])
    assert r.status_code == 200
    assert r.json()[0]["column_id"] == done["id"]


async def test_reorder_rejects_tasks_from_another_project(client):
    alice = await make_user(client, "alice@example.com")
    bob = await make_user(client, "bob@example.com")
    a = await make_project(client, alice["headers"], "A")
    b = await make_project(client, bob["headers"], "B")
    bobs_task = await _task(client, bob["headers"], b, "secret")

    r = await client.put(f"/columns/{a['column_id']}/task-order", json={"task_ids": [bobs_task["id"]]}, headers=alice["headers"])
    assert r.status_code == 400
    tasks = (await client.get(f"/projects/{b['id']}/tasks", headers=bob["headers"])).json()
    assert tasks[0]["column_id"] == b["column_id"]


async def test_reorder_rejects_duplicates_and_viewers(client):
    alice = await make_user(client, "alice@example.com")
    bob = await make_user(client, "bob@example.com")
    a = await make_project(client, alice["headers"])
    t1 = await _task(client, alice["headers"], a, "one")

    r = await client.put(f"/columns/{a['column_id']}/task-order", json={"task_ids": [t1["id"], t1["id"]]}, headers=alice["headers"])
    assert r.status_code == 400

    await client.post(f"/projects/{a['id']}/members", json={"user_id": bob["id"], "role": "viewer"}, headers=alice["headers"])
    r = await client.put(f"/columns/{a['column_id']}/task-order", json={"task_ids": [t1["id"]]}, headers=bob["headers"])
    assert r.status_code == 403


async def test_removing_member_unassigns_their_tasks(client):
    alice = await make_user(client, "alice@example.com")
    bob = await make_user(client, "bob@example.com")
    a = await make_project(client, alice["headers"])
    await client.post(f"/projects/{a['id']}/members", json={"user_id": bob["id"], "role": "editor"}, headers=alice["headers"])
    r = await client.post("/tasks", json={"column_id": a["column_id"], "work_package_id": a["wp_id"], "title": "T", "assigned_to": bob["id"]}, headers=alice["headers"])
    task_id = r.json()["id"]

    r = await client.delete(f"/projects/{a['id']}/members/{bob['id']}", headers=alice["headers"])
    assert r.status_code == 204
    tasks = (await client.get(f"/projects/{a['id']}/tasks", headers=alice["headers"])).json()
    assert next(t for t in tasks if t["id"] == task_id)["assigned_to"] is None


async def test_task_can_be_unassigned(client):
    alice = await make_user(client, "alice@example.com")
    a = await make_project(client, alice["headers"])
    r = await client.post("/tasks", json={"column_id": a["column_id"], "work_package_id": a["wp_id"], "title": "T", "assigned_to": alice["id"]}, headers=alice["headers"])
    r = await client.patch(f"/tasks/{r.json()['id']}", json={"assigned_to": None}, headers=alice["headers"])
    assert r.status_code == 200
    assert r.json()["assigned_to"] is None
