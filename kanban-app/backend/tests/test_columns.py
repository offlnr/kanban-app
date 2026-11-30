from tests.conftest import make_user


async def test_column_create_keeps_color(client):
    alice = await make_user(client, "alice@example.com")
    project = (await client.post("/projects/", json={"name": "P"}, headers=alice["headers"])).json()
    r = await client.post(f"/projects/{project['id']}/columns", json={"name": "Todo", "color": "#3b82f6"}, headers=alice["headers"])
    assert r.status_code == 201
    assert r.json()["color"] == "#3b82f6"
