import json
import traceback
from fastapi import APIRouter, HTTPException

from app.schemas import QueryRequest
from app.services.cache import get_cached, set_cache
from app.services.feedback import get_fewshot_feedback
from app.services.query_engine import query_evidence

router = APIRouter()


@router.post("/api/query")
def query(request: QueryRequest) -> dict:
    try:
        key = json.dumps(request.dict(), sort_keys=True)
        cached = get_cached("query", key, ttl_seconds=3600)
        if cached:
            return cached

        fewshot = get_fewshot_feedback(request.namespace, request.product_name, request.product_name)
        result = query_evidence(
            namespace=request.namespace,
            product_name=request.product_name,
            competitor_names=request.competitor_names,
            mode=request.mode,
            scope=request.scope,
            target_competitor=request.target_competitor,
            time_range=request.time_range,
            filters=request.filters.dict(),
            top_k=request.top_k,
            max_evidence_items=request.max_evidence_items,
            fewshot=fewshot,
        )
        set_cache("query", key, result, ttl_seconds=3600)
        return result
    except Exception as e:
        print(f"Query Error: {str(e)}")
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Internal Server Error: {str(e)}")
