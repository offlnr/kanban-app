from tests.conftest import make_user, make_project


async def test_project_work_packages_in_one_request(client):
    alice = await make_user(client, "alice@example.com")
    a = await make_project(client, alice["headers"])
    phase2 = (await client.post(f"/projects/{a['id']}/phases", json={"name": "F2", "order": 1}, headers=alice["headers"])).json()
    await client.post(f"/phases/{phase2['id']}/work-packages", json={"name": "WP2"}, headers=alice["headers"])

    r = await client.get(f"/projects/{a['id']}/work-packages", headers=alice["headers"])
    assert r.status_code == 200
    assert [wp["name"] for wp in r.json()] == ["WP1", "WP2"]


async def test_project_work_packages_requires_access(client):
    alice = await make_user(client, "alice@example.com")
    bob = await make_user(client, "bob@example.com")
    a = await make_project(client, alice["headers"])

    r = await client.get(f"/projects/{a['id']}/work-packages", headers=bob["headers"])
    assert r.status_code == 403


async def test_large_responses_are_gzipped(client):
    alice = await make_user(client, "alice@example.com")
    a = await make_project(client, alice["headers"])
    for i in range(30):
        await client.post("/tasks", json={"column_id": a["column_id"], "work_package_id": a["wp_id"], "title": f"Task {i}"}, headers=alice["headers"])

    r = await client.get(f"/projects/{a['id']}/tasks", headers={**alice["headers"], "Accept-Encoding": "gzip"})
    assert r.status_code == 200
    assert r.headers.get("content-encoding") == "gzip"
