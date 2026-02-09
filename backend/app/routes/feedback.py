from fastapi import APIRouter

from app.schemas import FeedbackRequest, FeedbackResponse, FeedbackStatsResponse
from app.services.feedback import store_feedback, feedback_stats_summary

router = APIRouter()


@router.post("/api/feedback", response_model=FeedbackResponse)
def feedback(request: FeedbackRequest) -> FeedbackResponse:
    store_feedback(
        namespace=request.namespace,
        product_name=request.product_name,
        doc_id=request.doc_id,
        chunk_id=request.chunk_id,
        permalink=request.permalink,
        corrections=request.corrections.dict(),
        note=request.note,
    )
    return FeedbackResponse(status="ok", applied=True)


@router.get("/api/feedback/stats", response_model=FeedbackStatsResponse)
def feedback_stats(namespace: str = "default", product_name: str = "default") -> FeedbackStatsResponse:
    stats = feedback_stats_summary(namespace, product_name)
    return FeedbackStatsResponse(**stats)
