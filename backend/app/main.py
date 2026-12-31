from contextlib import asynccontextmanager
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.core.database import Base, SessionLocal, engine
from app.routers import auth, chat, tasks, users
from app.seed import seed_data


def init_db_and_seed() -> None:
    """Create database tables if missing and run idempotent demo seeder."""
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_data(db)
    finally:
        db.close()


@asynccontextmanager
async def lifespan(_: FastAPI):
    if os.getenv("SKIP_STARTUP_SEED") != "1":
        init_db_and_seed()
    yield


settings = get_settings()

app = FastAPI(
    title="Moonlay Simple Task Management API",
    description="REST API & Gemini AI Assistant untuk manajemen task tim magang Moonlay Technologies.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(tasks.router)
app.include_router(chat.router)


@app.get("/health", tags=["Health"])
def health_check() -> dict[str, str]:
    """Simple health check endpoint."""
    return {"status": "ok"}
