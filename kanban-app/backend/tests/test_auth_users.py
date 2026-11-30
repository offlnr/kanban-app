from tests.conftest import make_user


async def test_login_is_rate_limited(client):
    await make_user(client, "alice@example.com")
    for _ in range(10):
        r = await client.post("/auth/login", data={"username": "alice@example.com", "password": "wrong-password"})
        assert r.status_code == 401
    r = await client.post("/auth/login", data={"username": "alice@example.com", "password": "password123"})
    assert r.status_code == 429
    assert "Retry-After" in r.headers


async def test_successful_login_resets_limit(client):
    await make_user(client, "alice@example.com")
    for _ in range(5):
        await client.post("/auth/login", data={"username": "alice@example.com", "password": "wrong-password"})
    r = await client.post("/auth/login", data={"username": "alice@example.com", "password": "password123"})
    assert r.status_code == 200
    for _ in range(9):
        r = await client.post("/auth/login", data={"username": "alice@example.com", "password": "wrong-password"})
        assert r.status_code == 401


async def test_refresh_returns_working_token(client):
    alice = await make_user(client, "alice@example.com")
    r = await client.post("/auth/refresh", headers=alice["headers"])
    assert r.status_code == 200
    token = r.json()["access_token"]
    r = await client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert r.json()["email"] == "alice@example.com"


async def test_invalid_token_is_rejected(client):
    r = await client.get("/auth/me", headers={"Authorization": "Bearer not-a-jwt"})
    assert r.status_code == 401


async def test_search_returns_public_profile_only(client):
    alice = await make_user(client, "alice@example.com")
    bob = await make_user(client, "bob@example.com")
    await client.patch("/users/me", json={"bio": "private bio"}, headers=bob["headers"])

    r = await client.get("/users/search", params={"email": "bob@example.com"}, headers=alice["headers"])
    assert r.status_code == 200
    assert set(r.json()) == {"id", "email", "full_name", "avatar_url"}


async def test_avatar_url_is_validated(client):
    alice = await make_user(client, "alice@example.com")
    r = await client.patch("/users/me", json={"avatar_url": "javascript:alert(1)"}, headers=alice["headers"])
    assert r.status_code == 422
    r = await client.patch("/users/me", json={"avatar_url": "data:image/png;base64," + "A" * 2_200_000}, headers=alice["headers"])
    assert r.status_code == 422
    r = await client.patch("/users/me", json={"avatar_url": "data:image/png;base64,AAAA"}, headers=alice["headers"])
    assert r.status_code == 200
