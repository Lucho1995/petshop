def test_register(client):
    resp = client.post("/api/v1/auth/register", json={
        "email": "newuser@example.com",
        "password": "Secure123!",
        "first_name": "New",
        "last_name": "User",
    })
    assert resp.status_code == 201
    data = resp.get_json()
    # Tokens travel only as httpOnly cookies, never in the body
    assert "access_token" not in data
    assert client.get_cookie("access_token_cookie", path="/api/") is not None
    assert client.get_cookie("refresh_token_cookie", path="/api/v1/auth/") is not None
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
    assert resp.get_json()["user"]["email"] == "login@example.com"
    assert client.get_cookie("access_token_cookie", path="/api/") is not None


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


def test_mutation_without_csrf_header_is_rejected(client):
    client.post("/api/v1/auth/register", json={
        "email": "csrf@example.com",
        "password": "Secure123!",
        "first_name": "Csrf",
        "last_name": "User",
    })
    resp = client.put("/api/v1/users/me", json={"first_name": "Hacked"})
    assert resp.status_code == 401


def test_logout_clears_session(client):
    client.post("/api/v1/auth/register", json={
        "email": "logout@example.com",
        "password": "Secure123!",
        "first_name": "Logout",
        "last_name": "User",
    })
    assert client.get("/api/v1/users/me").status_code == 200
    client.post("/api/v1/auth/logout")
    assert client.get("/api/v1/users/me").status_code == 401
