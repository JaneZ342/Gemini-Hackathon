import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import DATA_DIR, get_allowed_origins
from app.routes import health, ingest, query, demo, feedback
from app.storage.sqlite import init_db


def ensure_data_dirs() -> None:
    base = DATA_DIR
    os.makedirs(base, exist_ok=True)
    os.makedirs(os.path.join(base, "cache"), exist_ok=True)
    os.makedirs(os.path.join(base, "cache", "comment_rss"), exist_ok=True)
    os.makedirs(os.path.join(base, "docs"), exist_ok=True)
    os.makedirs(os.path.join(base, "index"), exist_ok=True)
    os.makedirs(os.path.join(base, "demo"), exist_ok=True)


ensure_data_dirs()
init_db()

app = FastAPI(title="Reddit Insights API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_allowed_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(ingest.router)
app.include_router(query.router)
app.include_router(demo.router)
app.include_router(feedback.router)
