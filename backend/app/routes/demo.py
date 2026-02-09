import json
import os
from fastapi import APIRouter

from app.config import DATA_DIR

router = APIRouter()


@router.get("/api/demo")
def demo() -> dict:
    path = os.path.join(DATA_DIR, "demo", "demo_response.json")
    fallback = os.path.join(os.getcwd(), "backend", "data", "demo", "demo_response.json")
    for candidate in [path, fallback]:
        if os.path.exists(candidate):
            with open(candidate, "r", encoding="utf-8") as f:
                return json.load(f)
    return {
        "mode": "product_reviews",
        "scope": "product",
        "product_name": "DemoProduct",
        "target_competitor": None,
        "time_range": "7d",
        "filters_applied": {},
        "facet_counts": {},
        "executive_summary": "insufficient_data",
        "aspect_summaries": [],
        "highlights": {"what_users_like": [], "what_users_dislike": [], "open_questions": []},
        "evidence_items": [],
        "competitor_kpis": [],
        "retrieval": {"top_k": 0, "sources": []},
    }
