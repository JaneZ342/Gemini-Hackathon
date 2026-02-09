import json
from fastapi import APIRouter

from app.schemas import IngestRequest, IngestResponse
from app.services.cache import get_cached, set_cache
from app.services.ingest_pipeline import ingest_and_index

router = APIRouter()


@router.post("/api/ingest", response_model=IngestResponse)
def ingest(request: IngestRequest) -> IngestResponse:
    key = json.dumps(request.dict(), sort_keys=True)
    cached = get_cached("ingest", key, ttl_seconds=600)
    if cached:
        return IngestResponse(**cached)

    result = ingest_and_index(
        namespace=request.namespace,
        product_name=request.product_name,
        competitor_names=request.competitor_names,
        time_range=request.time_range,
        subreddits=request.subreddits,
        max_items=request.max_items,
    )
    payload = {
        "namespace": request.namespace,
        "product_name": request.product_name,
        "time_range": request.time_range,
        **result,
    }
    set_cache("ingest", key, payload, ttl_seconds=600)
    return IngestResponse(**payload)
