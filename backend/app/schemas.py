from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field


class IngestRequest(BaseModel):
    namespace: str = "default"
    product_name: str
    competitor_names: List[str] = Field(default_factory=list)
    time_range: str = "7d"
    subreddits: List[str] = Field(default_factory=lambda: ["all"])
    max_items: int = 200


class IngestResponse(BaseModel):
    namespace: str
    product_name: str
    time_range: str
    ingested_docs: int
    new_docs: int
    embedded_chunks: int
    labeled_items: int
    index_path: str
    last_updated: str


class QueryFilters(BaseModel):
    sentiment: str = "any"
    aspect: str = "any"
    user_type: str = "any"
    product_usage_status: str = "any"
    min_inference_confidence: float = 0.0
    min_credibility_score: float = 0.0


class QueryRequest(BaseModel):
    namespace: str = "default"
    product_name: str
    competitor_names: List[str] = Field(default_factory=list)
    mode: str
    scope: str
    target_competitor: Optional[str] = None
    time_range: str
    filters: QueryFilters
    top_k: int = 12
    max_evidence_items: int = 50


class FeedbackCorrections(BaseModel):
    sentiment_label: Optional[str] = None
    sentiment_score: Optional[float] = None
    aspect_tags: Optional[List[str]] = None
    user_type: Optional[str] = None
    product_usage_status: Optional[str] = None
    manipulation_risk: Optional[str] = None
    credibility_score: Optional[float] = None


class FeedbackRequest(BaseModel):
    namespace: str = "default"
    product_name: str
    doc_id: str
    chunk_id: Optional[str] = None
    permalink: str
    corrections: FeedbackCorrections
    note: Optional[str] = None


class FeedbackResponse(BaseModel):
    status: str
    applied: bool


class FeedbackStatsResponse(BaseModel):
    status: str
    total_feedback: int
    corrections_by_field: Dict[str, int]
    spam_rate_delta: float
    top_corrected_aspects: List[Dict[str, Any]]
