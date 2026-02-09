import os
import json
from typing import Any, Dict, List, Tuple

from app.config import DATA_DIR
from app.services.embeddings import embed_texts
from app.services.vector_store import FaissVectorStore
from app.services.labeling import label_aspects, label_sentiment, infer_user_group, review_quality
from app.services.credibility import label_trust_fields
from app.services.llm import summarize_with_llm, summarize_heuristic, filter_relevance_for_mode
from app.services.utils import now_iso
from app.storage.sqlite import fetch_chunks_by_ids, fetch_overrides


def _index_dir(namespace: str, product_name: str) -> str:
    return os.path.join(DATA_DIR, "index", namespace, product_name)


def _build_retrieval_query(
    product_name: str,
    competitor_names: List[str],
    mode: str,
    scope: str,
    target_competitor: str | None,
    filters: Dict[str, Any],
) -> str:
    pieces = [product_name, mode, scope]
    if competitor_names:
        pieces.extend(competitor_names)
    if target_competitor:
        pieces.append(target_competitor)
    for key, value in filters.items():
        if value and value != "any":
            pieces.append(f"{key}:{value}")
    return " ".join(pieces)


def _adjust_vector(vec: List[float], target_dim: int) -> List[float]:
    if len(vec) == target_dim:
        return vec
    if len(vec) > target_dim:
        return vec[:target_dim]
    return vec + [0.0] * (target_dim - len(vec))


def _apply_overrides(item: Dict[str, Any], overrides: Dict[str, Dict[str, Any]]) -> Dict[str, bool]:
    flags = {"sentiment": False, "aspect": False, "user_group": False, "trust": False}
    for field, value in overrides.items():
        if field in ["sentiment_label", "sentiment_score"]:
            item[field] = value
            flags["sentiment"] = True
        elif field == "aspect_tags":
            item[field] = value
            flags["aspect"] = True
        elif field in ["user_type", "product_usage_status", "inference_confidence"]:
            item[field] = value
            flags["user_group"] = True
        elif field in ["credibility_score"]:
            item[field] = value
            flags["trust"] = True
    return flags


def _group_overrides(rows: List[Dict[str, Any]]) -> Dict[str, Dict[str, Any]]:
    grouped: Dict[str, Dict[str, Any]] = {}
    for row in rows:
        key = row.get("chunk_id") or row.get("doc_id")
        grouped.setdefault(key, {})
        try:
            grouped[key][row["field"]] = json.loads(row["value_json"])
        except Exception:
            grouped[key][row["field"]] = row["value_json"]
    return grouped


def _build_facet_counts(items: List[Dict[str, Any]]) -> Dict[str, Dict[str, int]]:
    facets = {
        "sentiment": {"positive": 0, "neutral": 0, "negative": 0, "mixed": 0, "unknown": 0},
        "aspect": {
            "pricing": 0,
            "support": 0,
            "features": 0,
            "onboarding": 0,
            "reliability": 0,
            "reporting": 0,
            "integrations": 0,
            "performance": 0,
            "security": 0,
            "ux": 0,
            "other": 0,
        },
        "user_type": {
            "current_customer": 0,
            "former_customer": 0,
            "evaluating": 0,
            "competitor_user": 0,
            "industry_peer": 0,
            "employee": 0,
            "unknown": 0,
        },
        "credibility_bucket": {"high": 0, "medium": 0, "low": 0},
    }
    for item in items:
        facets["sentiment"][item.get("sentiment_label", "unknown")] += 1
        for aspect in item.get("aspect_tags", ["other"]):
            facets["aspect"][aspect] += 1
        facets["user_type"][item.get("user_type", "unknown")] += 1
        score = item.get("credibility_score", 0.0)
        if score >= 0.7:
            facets["credibility_bucket"]["high"] += 1
        elif score >= 0.4:
            facets["credibility_bucket"]["medium"] += 1
        else:
            facets["credibility_bucket"]["low"] += 1
    return facets


def _filter_items(items: List[Dict[str, Any]], filters: Dict[str, Any]) -> List[Dict[str, Any]]:
    sentiment = filters.get("sentiment", "any")
    aspect = filters.get("aspect", "any")
    user_type = filters.get("user_type", "any")
    usage = filters.get("product_usage_status", "any")
    min_conf = float(filters.get("min_inference_confidence", 0.0))
    min_cred = float(filters.get("min_credibility_score", 0.0))

    results = []
    for item in items:
        if sentiment != "any" and item.get("sentiment_label") != sentiment:
            continue
        if aspect != "any" and aspect not in item.get("aspect_tags", []):
            continue
        if user_type != "any" and item.get("user_type") != user_type:
            continue
        if usage != "any" and item.get("product_usage_status") != usage:
            continue
        if item.get("inference_confidence", 0.0) < min_conf:
            continue
        if item.get("credibility_score", 0.0) < min_cred:
            continue
        results.append(item)
    return results


def _compute_competitor_kpis(
    product_name: str,
    competitor_name: str,
    items: List[Dict[str, Any]],
) -> Dict[str, Any]:
    if not items:
        return {
            "competitor_name": competitor_name,
            "positioning_summary": "insufficient_data",
            "kpis": [],
        }
    competitor_mentions = [i for i in items if competitor_name.lower() in i.get("snippet", "").lower()]
    product_mentions = [i for i in items if product_name.lower() in i.get("snippet", "").lower()]
    total = len(competitor_mentions) + len(product_mentions)
    share_voice = len(competitor_mentions) / total if total > 0 else 0.0

    sentiment_map = {"positive": 0.6, "neutral": 0.0, "negative": -0.6, "mixed": 0.0}
    comp_scores = [sentiment_map.get(i.get("sentiment_label", "neutral"), 0.0) for i in competitor_mentions]
    prod_scores = [sentiment_map.get(i.get("sentiment_label", "neutral"), 0.0) for i in product_mentions]
    comp_net = sum(comp_scores) / len(comp_scores) if comp_scores else 0.0
    prod_net = sum(prod_scores) / len(prod_scores) if prod_scores else 0.0

    switching_terms = ["switched from", "moved from", "replaced", "migrated to", "changed to"]
    pricing_terms = ["price", "pricing", "expensive", "cheaper", "cost", "billing", "subscription"]
    reliability_terms = ["bug", "crash", "down", "outage", "broken", "latency", "slow", "unreliable", "fails"]

    def rate(terms: List[str]) -> float:
        matches = [i for i in competitor_mentions if any(t in i.get("snippet", "").lower() for t in terms)]
        return len(matches) / len(competitor_mentions) if competitor_mentions else 0.0

    support_scores = [
        i.get("sentiment_score", 0.0)
        for i in competitor_mentions
        if "support" in i.get("aspect_tags", [])
    ]
    support_index = sum(support_scores) / len(support_scores) if support_scores else 0.0

    kpis = [
        {"kpi": "Share of Voice", "definition": "competitor / (competitor + product mentions)", "value": share_voice, "confidence": 0.5, "evidence_quotes": []},
        {"kpi": "Net Sentiment Score", "definition": "avg sentiment for competitor evidence", "value": comp_net, "confidence": 0.5, "evidence_quotes": []},
        {"kpi": "Sentiment Delta vs Product", "definition": "competitor net - product net", "value": comp_net - prod_net, "confidence": 0.5, "evidence_quotes": []},
        {"kpi": "Switching Intent Rate", "definition": "fraction mentioning switches", "value": rate(switching_terms), "confidence": 0.5, "evidence_quotes": []},
        {"kpi": "Pricing Sensitivity Rate", "definition": "fraction mentioning pricing", "value": rate(pricing_terms), "confidence": 0.5, "evidence_quotes": []},
        {"kpi": "Support Experience Index", "definition": "avg sentiment for support aspect", "value": support_index, "confidence": 0.4, "evidence_quotes": []},
        {"kpi": "Reliability Incident Rate", "definition": "fraction mentioning reliability", "value": rate(reliability_terms), "confidence": 0.4, "evidence_quotes": []},
        {"kpi": "Top 3 Integration/Feature Differentiators", "definition": "top phrases grounded in evidence", "value": "insufficient_data", "confidence": 0.2, "evidence_quotes": []},
        {
            "kpi": "Verified-detail Rate",
            "definition": "fraction with review_quality=high",
            "value": len([i for i in competitor_mentions if i.get("review_quality") == "high"]) / len(competitor_mentions) if competitor_mentions else 0.0,
            "confidence": 0.4,
            "evidence_quotes": []
        },
    ]
    return {
        "competitor_name": competitor_name,
        "positioning_summary": "insufficient_data",
        "kpis": kpis,
    }


def query_evidence(
    namespace: str,
    product_name: str,
    competitor_names: List[str],
    mode: str,
    scope: str,
    target_competitor: str | None,
    time_range: str,
    filters: Dict[str, Any],
    top_k: int,
    max_evidence_items: int,
    fewshot: List[Dict[str, Any]],
) -> Dict[str, Any]:
    # DIRECT CONTEXT MODE (RAG DISABLED)
    # Skip embedding query and vector search. Just fetch latest chunks from DB.
    # This prevents 429 quota errors and simplifies the pipeline.
    
    from app.storage.sqlite import fetch_chunks_by_namespace
    
    # 1. Fetch all chunks for this product (Hackathon scale: ~200 items, totally fine in memory)
    all_chunks_rows = fetch_chunks_by_namespace(namespace, product_name)
    all_chunks = [dict(row) for row in all_chunks_rows]
    
    # 2. Sort by relevance/freshness (simulating retrieval)
    # We prefer 'reddit_comment_rss' source and newer items.
    def relevance_sort(c):
        score = 0
        if c.get("source") == "reddit_comment_rss":
            score += 10
        # You could parse created_at here if string format allows, but for now source is main filter
        return score

    all_chunks.sort(key=relevance_sort, reverse=True)
    
    # 3. Candidate pool (simulating "retrieval")
    # Increase depth to allow for mode-based relevance filtering.
    candidates = all_chunks[: max(top_k * 10, 120)]

    # 4. LLM mode relevance filtering (cheap: booleans only)
    # Filter mostly comment chunks first to keep prompts clean.
    comment_candidates = [c for c in candidates if c.get("source") == "reddit_comment_rss" and c.get("text")]
    # If no comment chunks exist, fall back to whatever we have.
    base_candidates = comment_candidates if comment_candidates else candidates

    # Keep the number of items we send to LLM bounded.
    llm_pool = base_candidates[:120]
    llm_texts = [c.get("text", "")[:600] for c in llm_pool]

    # In competitor mode, pick a target competitor if missing.
    if mode == "competitor_comparison" and not target_competitor and competitor_names:
        target_competitor = competitor_names[0]

    keep_mask = filter_relevance_for_mode(
        llm_texts,
        product_name=product_name,
        competitor_names=competitor_names,
        mode=mode,
        target_competitor=target_competitor,
    )
    kept_chunks = [c for c, keep in zip(llm_pool, keep_mask) if keep]

    # Final chunk list for scoring & display
    chunks = kept_chunks[: max(top_k * 5, 80)]
    
    # RAG CODE REMOVED:
    # index_dir = _index_dir(namespace, product_name)
    # retrieval_query = ...
    # query_vectors = embed_texts([retrieval_query])
    # ...
    # results = store.search(...)
    
    overrides = _group_overrides(fetch_overrides(namespace, product_name))

    aspect_sentiment_scores: Dict[str, List[float]] = {}
    evidence_items: List[Dict[str, Any]] = []
    for chunk in chunks:
        # Use stored LLM labels if available
        # chunk keys: sentiment_label, sentiment_score, aspect_tags, credibility_score, user_type, relevance
        
        # Parse stored JSON aspect tags if string
        stored_aspects = chunk.get("aspect_tags")
        if isinstance(stored_aspects, str) and stored_aspects.startswith("["):
            try:
                aspect_tags = json.loads(stored_aspects)
            except Exception:
                aspect_tags = label_aspects(chunk.get("text", ""))
        elif isinstance(stored_aspects, list):
            aspect_tags = stored_aspects
        else:
            aspect_tags = label_aspects(chunk.get("text", ""))

        # Skip irrelevant chunks if relevance flag is 0
        if chunk.get("relevance") == 0:
            continue

        if chunk.get("sentiment_label"):
            sentiment_label = chunk["sentiment_label"]
            sentiment_score = float(chunk.get("sentiment_score", 0.0))
        else:
            sentiment_label, sentiment_score = label_sentiment(chunk.get("text", ""))

        if chunk.get("user_type"):
            user_type = chunk["user_type"]
            # Usage status and confidence not currently stored in DB, infer them or use defaults
            # To keep it simple, we re-infer usage status if needed or just use "unknown"
            _, usage_status, confidence, _ = infer_user_group(chunk.get("text", ""))
        else:
            user_type, usage_status, confidence, _ = infer_user_group(chunk.get("text", ""))

        if chunk.get("credibility_score") is not None:
            credibility = float(chunk["credibility_score"])
            # Risk not stored directly as bucket, re-compute
            # But we can approximate. For now, rely on label_trust_fields if we want full trust metadata
            # Or just use the score.
            # Let's use the score and compute risk bucket.
            risk = "medium" # default
            # We can't easily reverse engineer manipulation score from credibility score
            # So we might still run label_trust_fields for consistency if needed, 
            # OR just trust the LLM score.
            # Let's trust LLM score for credibility.
        else:
            credibility = 0.5 # placeholder

        aspect_sentiment_scores.setdefault(aspect_tags[0] if aspect_tags else "other", []).append(sentiment_score)
        
        item = {
            "doc_id": chunk.get("doc_id"),
            "chunk_id": chunk.get("chunk_id"),
            "permalink": chunk.get("permalink"),
            "created_at": chunk.get("created_at"),
            "subreddit": chunk.get("subreddit"),
            "snippet": chunk.get("text", "")[:260].strip(),
            "sentiment_label": sentiment_label,
            "sentiment_score": sentiment_score,
            "aspect_tags": aspect_tags,
            "user_type": user_type,
            "product_usage_status": usage_status if 'usage_status' in locals() else 'unclear',
            "inference_confidence": confidence if 'confidence' in locals() else 0.5,
            "credibility_score": credibility,
            "review_quality": review_quality(chunk.get("text", "")),
        }
        override_flags = _apply_overrides(item, overrides.get(chunk.get("chunk_id"), {}))
        item["human_overrides"] = override_flags
        evidence_items.append(item)

    for item in evidence_items:
        # Credibility-only mode: no manipulation risk / trust lens.
        # Only overwrite credibility if not overridden by human.
        if not item["human_overrides"].get("trust"):
            heuristic_cred, _heuristic_risk = label_trust_fields(
                {"text": item.get("snippet"), "aspect_tags": item.get("aspect_tags")},
                item.get("sentiment_score", 0.0),
                aspect_sentiment_scores,
            )
            # If credibility_score is default placeholder, replace it with heuristic score.
            if item["credibility_score"] == 0.5:
                item["credibility_score"] = heuristic_cred


    filtered = _filter_items(evidence_items, filters)[:max_evidence_items]
    facets = _build_facet_counts(filtered)

    context = {
        "mode": mode,
        "scope": scope,
        "product_name": product_name,
        "target_competitor": target_competitor,
        "time_range": time_range,
    }
    
    summary = None
    summary_meta = {"source": "skipped", "provider": "none", "error": None}

    # Only call LLM if we actually have data to summarize.
    if filtered:
        summary_meta = {"source": "llm", "provider": "gemini", "error": None}
        summary = summarize_with_llm(context, filtered, fewshot)
        if not summary or "error" in summary:
            llm_error = summary.get("error") if summary else None
            summary_meta = {"source": "heuristic", "provider": "gemini", "error": llm_error}
            summary = summarize_heuristic(filtered, llm_error)
    else:
        # No evidence? Don't waste an LLM call.
        summary = summarize_heuristic(filtered)
        summary_meta["error"] = "No evidence found to summarize."

    competitor_kpis = []
    if mode == "competitor_comparison" and target_competitor:
        competitor_kpis.append(_compute_competitor_kpis(product_name, target_competitor, filtered))

    retrieval_sources = []
    for chunk in chunks:
        retrieval_sources.append(
            {
                "doc_id": chunk.get("doc_id"),
                "chunk_id": chunk.get("chunk_id"),
                "permalink": chunk.get("permalink"),
                "subreddit": chunk.get("subreddit"),
                "created_at": chunk.get("created_at"),
                "snippet": chunk.get("text", "")[:240].strip(),
            }
        )

    return {
        "mode": mode,
        "scope": scope,
        "product_name": product_name,
        "target_competitor": target_competitor,
        "time_range": time_range,
        "filters_applied": filters,
        "facet_counts": facets,
        "executive_summary": summary.get("executive_summary", "insufficient_data"),
        "aspect_summaries": summary.get("aspect_summaries", []),
        "highlights": summary.get("highlights", {}),
        "summary_meta": summary_meta,
        "evidence_items": filtered,
        "competitor_kpis": competitor_kpis,
        "retrieval": {"top_k": top_k, "sources": retrieval_sources},
        "generated_at": now_iso(),
    }
