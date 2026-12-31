import os

# Prevent startup lifespan from connecting to PostgreSQL during isolated pytest runs.
os.environ["SKIP_STARTUP_SEED"] = "1"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import Base, get_db
from app.core.security import hash_password
from app.main import app
from app.models.user import User

SQLALCHEMY_TEST_URL = "sqlite:///:memory:"

test_engine = create_engine(
    SQLALCHEMY_TEST_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)


@event.listens_for(test_engine, "connect")
def _enable_sqlite_foreign_keys(dbapi_connection, _connection_record) -> None:
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


@pytest.fixture()
def db_session() -> Session:
    Base.metadata.create_all(bind=test_engine)
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()
        Base.metadata.drop_all(bind=test_engine)


@pytest.fixture()
def client(db_session: Session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture()
def test_users(db_session: Session) -> dict[str, User]:
    agil = User(
        name="Agil Pratama",
        email="agil@moonlay.com",
        password_hash=hash_password("password123"),
    )
    siti = User(
        name="Siti Rahma",
        email="siti@moonlay.com",
        password_hash=hash_password("password123"),
    )
    db_session.add_all([agil, siti])
    db_session.commit()
    db_session.refresh(agil)
    db_session.refresh(siti)
    return {"agil": agil, "siti": siti}


@pytest.fixture()
def auth_headers(client: TestClient, test_users: dict[str, User]) -> dict[str, str]:
    response = client.post(
        "/auth/login",
        json={"email": "agil@moonlay.com", "password": "password123"},
    )
    assert response.status_code == 200
    token = response.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
