import os
from typing import List


def get_env(name: str, default: str | None = None) -> str | None:
    value = os.getenv(name)
    if value is None or value == "":
        return default
    return value


def get_allowed_origins() -> List[str]:
    raw = get_env("ALLOWED_ORIGINS", "")
    if not raw:
        vercel_url = os.getenv("VERCEL_URL")
        if vercel_url:
            return [f"https://{vercel_url}", "http://localhost:3000"]
        return ["http://localhost:3000"]
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


def resolve_data_dir() -> str:
    default = "/tmp/data" if os.getenv("VERCEL") else "backend/data"
    data_dir = get_env("DATA_DIR", default) or default
    if os.path.isabs(data_dir):
        return data_dir
    return os.path.join(os.getcwd(), data_dir)


DATA_DIR = resolve_data_dir()
EMBEDDING_PROVIDER = get_env("EMBEDDING_PROVIDER", "gemini")
EMBEDDING_API_KEY = get_env("EMBEDDING_API_KEY", "")
LLM_PROVIDER = get_env("LLM_PROVIDER", "gemini")
LLM_API_KEY = get_env("LLM_API_KEY", "")
