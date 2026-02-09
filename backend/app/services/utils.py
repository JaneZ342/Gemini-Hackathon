import hashlib
import json
import os
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def parse_time_range(time_range: str) -> timedelta:
    if time_range == "24h":
        return timedelta(hours=24)
    if time_range == "7d":
        return timedelta(days=7)
    return timedelta(days=30)


def within_time_range(dt: datetime, time_range: str) -> bool:
    window = parse_time_range(time_range)
    return dt >= datetime.now(timezone.utc) - window


def sha256_text(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def read_json(path: str, default: Any) -> Any:
    if not os.path.exists(path):
        return default
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def write_json(path: str, payload: Any) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)


def safe_get(d: Dict[str, Any], key: str, default: Any) -> Any:
    value = d.get(key)
    if value is None:
        return default
    return value


def simple_tokenize(text: str) -> List[str]:
    return [token.strip(".,!?()[]{}:;\"'").lower() for token in text.split()]
