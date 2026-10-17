import pytest

from app import create_app
from app.extensions import db as _db


@pytest.fixture(scope="session")
def app():
    app = create_app("testing")
    with app.app_context():
        _db.create_all()
        yield app
        _db.drop_all()


@pytest.fixture(scope="function")
def db(app):
    with app.app_context():
        _db.session.begin_nested()
        yield _db
        _db.session.rollback()


@pytest.fixture
def client(app):
    return app.test_client()


@pytest.fixture
def auth_headers(client):
    client.post("/api/v1/auth/register", json={
        "email": "test@example.com",
        "password": "Test1234!",
        "first_name": "Test",
        "last_name": "User",
    })
    resp = client.post("/api/v1/auth/login", json={
        "email": "test@example.com",
        "password": "Test1234!",
    })
    # The session lives in httpOnly cookies kept by the test client; mutating
    # requests only need to echo the CSRF cookie back.
    csrf = client.get_cookie("csrf_access_token", path="/").value
    return {"X-CSRF-TOKEN": csrf}
