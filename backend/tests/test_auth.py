def test_register(client):
    resp = client.post("/api/v1/auth/register", json={
        "email": "newuser@example.com",
        "password": "Secure123!",
        "first_name": "New",
        "last_name": "User",
    })
    assert resp.status_code == 201
    data = resp.get_json()
    assert "access_token" in data
    assert "refresh_token" in data
    assert data["user"]["email"] == "newuser@example.com"


def test_register_duplicate(client):
    payload = {
        "email": "dup@example.com",
        "password": "Secure123!",
        "first_name": "Dup",
        "last_name": "User",
    }
    client.post("/api/v1/auth/register", json=payload)
    resp = client.post("/api/v1/auth/register", json=payload)
    assert resp.status_code == 409


def test_login(client):
    client.post("/api/v1/auth/register", json={
        "email": "login@example.com",
        "password": "Secure123!",
        "first_name": "Login",
        "last_name": "User",
    })
    resp = client.post("/api/v1/auth/login", json={
        "email": "login@example.com",
        "password": "Secure123!",
    })
    assert resp.status_code == 200
    assert "access_token" in resp.get_json()


def test_login_wrong_password(client):
    client.post("/api/v1/auth/register", json={
        "email": "wrong@example.com",
        "password": "Secure123!",
        "first_name": "Wrong",
        "last_name": "User",
    })
    resp = client.post("/api/v1/auth/login", json={
        "email": "wrong@example.com",
        "password": "BadPassword!",
    })
    assert resp.status_code == 401


def test_protected_route_without_token(client):
    resp = client.get("/api/v1/users/me")
    assert resp.status_code == 401
