import json
import os
from datetime import datetime, timezone, timedelta
from typing import Any, Optional

from app.config import DATA_DIR
from app.services.utils import sha256_text


def _cache_path(prefix: str, key: str) -> str:
    base = os.path.join(DATA_DIR, "cache")
    os.makedirs(base, exist_ok=True)
    return os.path.join(base, f"{prefix}_{sha256_text(key)}.json")


def get_cached(prefix: str, key: str, ttl_seconds: int) -> Optional[Any]:
    path = _cache_path(prefix, key)
    if not os.path.exists(path):
        return None
    with open(path, "r", encoding="utf-8") as f:
        payload = json.load(f)
    expires_at = payload.get("expires_at")
    if not expires_at:
        return None
    if datetime.fromisoformat(expires_at) < datetime.now(timezone.utc):
        return None
    return payload.get("data")


def set_cache(prefix: str, key: str, data: Any, ttl_seconds: int) -> str:
    path = _cache_path(prefix, key)
    expires_at = (datetime.now(timezone.utc) + timedelta(seconds=ttl_seconds)).isoformat()
    payload = {"expires_at": expires_at, "data": data}
    with open(path, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
    return path
