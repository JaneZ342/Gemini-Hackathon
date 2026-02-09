import json
import logging
import time
import os
from typing import Any, Dict, List

from app.config import LLM_API_KEY, LLM_PROVIDER

logger = logging.getLogger(__name__)

_MODEL_CACHE_TTL_SECONDS = 10 * 60
_MODEL_CACHE_EXPIRES_AT = 0.0
_MODEL_CACHE_CANDIDATES: List[str] = []
_MODEL_CACHE_AVAILABLE_SAMPLE = ""
_MODEL_SELECTED_NAME = ""
_MODEL_SELECTED_EXPIRES_AT = 0.0


def _is_rate_limited_error(err_text: str) -> bool:
    s = (err_text or "").lower()
    return "429" in s or "too many requests" in s or "resource_exhausted" in s or "rate limit" in s


def _build_model_candidates_from_list(genai) -> tuple[List[str], str]:
    """
    Returns (candidate_model_names, available_sample_string)
    """
    preferred_basenames = [
        "gemini-1.5-flash",
        "gemini-1.5-pro",
        "gemini-1.0-pro",
        "gemini-pro",
        # newer naming sometimes appears as 2.x; list_models will tell us what's available
        "gemini-2.0-flash",
        "gemini-2.0-pro",
    ]

    def _variants(name: str) -> List[str]:
        if name.startswith("models/"):
            return [name, name.replace("models/", "", 1)]
        return [name, f"models/{name}"]

    available: set[str] = set()
    available_models: list[tuple[str, list[str]]] = []
    for m in genai.list_models():
        n = getattr(m, "name", None)
        if isinstance(n, str) and n:
            available.add(n)
            methods = getattr(m, "supported_generation_methods", None) or []
            if isinstance(methods, (list, tuple)):
                methods_list = [str(x) for x in methods]
            else:
                methods_list = []
            available_models.append((n, methods_list))

    sample = ", ".join(sorted(list(available))[:10])

    candidates: List[str] = []
    seen: set[str] = set()
    for base in preferred_basenames:
        for v in _variants(base):
            if v in available and v not in seen:
                seen.add(v)
                candidates.append(v)

    if not candidates and available_models:
        compatible = []
        for name, methods in available_models:
            if "generateContent" in methods or "generate_content" in methods:
                compatible.append(name)

        def rank(name: str) -> tuple[int, int, str]:
            s = name.lower()
            flash_rank = 0 if "flash" in s else 1
            pro_rank = 0 if "pro" in s else 1
            return (flash_rank, pro_rank, s)

        compatible.sort(key=rank)
        for name in compatible[:10]:
            if name not in seen:
                seen.add(name)
                candidates.append(name)

    return candidates, sample


def _get_model_candidates(genai, *, force_refresh: bool = False) -> tuple[List[str], str]:
    global _MODEL_CACHE_EXPIRES_AT, _MODEL_CACHE_CANDIDATES, _MODEL_CACHE_AVAILABLE_SAMPLE
    now = time.time()
    if (not force_refresh) and _MODEL_CACHE_CANDIDATES and now < _MODEL_CACHE_EXPIRES_AT:
        return _MODEL_CACHE_CANDIDATES, _MODEL_CACHE_AVAILABLE_SAMPLE

    try:
        candidates, sample = _build_model_candidates_from_list(genai)
        _MODEL_CACHE_CANDIDATES = candidates
        _MODEL_CACHE_AVAILABLE_SAMPLE = sample
        _MODEL_CACHE_EXPIRES_AT = now + _MODEL_CACHE_TTL_SECONDS
        return candidates, sample
    except Exception as e:
        # If listing models fails (including 429), don't block; we'll try hardcoded names.
        logger.warning(f"Gemini list_models failed (will try hardcoded models): {e}")
        _MODEL_CACHE_CANDIDATES = []
        _MODEL_CACHE_AVAILABLE_SAMPLE = ""
        _MODEL_CACHE_EXPIRES_AT = now + 60  # short TTL on failure
        return [], ""


def _select_generation_model(genai, *, force_refresh: bool = False) -> tuple[str, str]:
    """
    Pick a model that supports generateContent based on list_models().
    Returns (model_name, available_sample).
    """
    global _MODEL_SELECTED_NAME, _MODEL_SELECTED_EXPIRES_AT
    now = time.time()
    if (not force_refresh) and _MODEL_SELECTED_NAME and now < _MODEL_SELECTED_EXPIRES_AT:
        return _MODEL_SELECTED_NAME, _MODEL_CACHE_AVAILABLE_SAMPLE

    candidates, sample = _get_model_candidates(genai, force_refresh=force_refresh)
    if not candidates:
        # As a last resort, prefer 2.5 flash naming.
        fallback = "gemini-2.5-flash"
        _MODEL_SELECTED_NAME = fallback
        _MODEL_SELECTED_EXPIRES_AT = now + 60
        return fallback, sample

    def rank(name: str) -> tuple[int, int, int, str]:
        s = (name or "").lower()
        # Prefer gemini-2.5-flash, then any flash, then pro.
        r25 = 0 if "2.5" in s else 1
        rflash = 0 if "flash" in s else 1
        rpro = 0 if "pro" in s else 1
        return (r25, rflash, rpro, s)

    candidates.sort(key=rank)
    chosen = candidates[0]
    _MODEL_SELECTED_NAME = chosen
    _MODEL_SELECTED_EXPIRES_AT = now + _MODEL_CACHE_TTL_SECONDS
    return chosen, sample


def _llm_call(prompt: str) -> str:
    if not LLM_API_KEY:
        logger.warning("LLM_API_KEY is missing.")
        return "Error: Invalid/Missing LLM_API_KEY."

    key_suffix = LLM_API_KEY[-4:] if len(LLM_API_KEY) > 4 else "SHORT"

    import google.generativeai as genai

    genai.configure(api_key=LLM_API_KEY)

    # Prefer modern model names (2026): 2.5 flash first.
    preferred_models = [
        "gemini-2.5-flash",
        "models/gemini-2.5-flash",
        "gemini-2.5-pro",
        "models/gemini-2.5-pro",
        "gemini-2.0-flash",
        "models/gemini-2.0-flash",
    ]

    def _try_one(model_name: str) -> tuple[str | None, str | None]:
        """
        Returns (text, err_text). Exactly one is non-null.
        Tries with response_mime_type first, then retries without it if that seems unsupported.
        """
        try:
            model = genai.GenerativeModel(
                model_name,
                generation_config={"response_mime_type": "application/json"},
            )
            resp = model.generate_content(prompt)
            return (resp.text or ""), None
        except Exception as e:
            err = str(e)
            lower = err.lower()
            # If response_mime_type is not supported, retry without it once.
            if "response_mime_type" in lower or "mime" in lower or "application/json" in lower:
                try:
                    model = genai.GenerativeModel(model_name)
                    resp = model.generate_content(prompt)
                    return (resp.text or ""), None
                except Exception as e2:
                    return None, str(e2)
            return None, err

    def _should_continue_on_429(err_text: str) -> bool:
        # Some models/projects show free-tier limits of 0. In that case, trying another model can work.
        s = (err_text or "").lower()
        return "limit: 0" in s or "quota exceeded for metric" in s

    # First, try preferred models (cheap, no list_models call).
    last_err = ""
    for name in preferred_models:
        out, err = _try_one(name)
        if err is None:
            return out
        last_err = err
        if _is_rate_limited_error(err):
            if _should_continue_on_429(err):
                # Likely model-level quota=0; try next model.
                continue
            return f"Error: Gemini rate limited (429). (Key: ...{key_suffix}, Model: {name}, Raw: {err})"
        if "404" in err.lower() or "not found" in err.lower():
            continue

    # If preferred list fails, do a single model discovery pass and try the top discovered model.
    try:
        selected, sample = _select_generation_model(genai, force_refresh=True)
        out, err = _try_one(selected)
        if err is None:
            return out
        if _is_rate_limited_error(err):
            if _should_continue_on_429(err):
                return (
                    "Error: Gemini model quota appears to be 0 for available models in this project. "
                    f"(Key: ...{key_suffix}, Selected: {selected}, Raw: {err}, Available sample: {sample})"
                )
            return f"Error: Gemini rate limited (429). (Key: ...{key_suffix}, Model: {selected}, Raw: {err})"
        return f"Error: Gemini generateContent failed. (Key: ...{key_suffix}, Model: {selected}, Raw: {err}, Available sample: {sample})"
    except Exception as e:
        return f"Error: Gemini model discovery failed. (Key: ...{key_suffix}, Raw: {e}, Last: {last_err})"


def _build_prompt(context: Dict[str, Any], evidence: List[Dict[str, Any]], fewshot: List[Dict[str, Any]]) -> str:
    product = context.get('product_name', 'the product')
    return (
        f"You are a top-tier Product Strategy Consultant analyzing Reddit feedback for '{product}'. "
        "Your goal is to tell the 'Story of the Product' right now. "
        "Do not just summarize list items. Synthesize the user sentiment into a coherent narrative.\n"
        "\n"
        "**CRITICAL INSTRUCTION: GROUNDED REALITY ONLY**\n"
        "- You must ONLY use the provided Evidence snippets.\n"
        "- Do NOT hallucinate features or complaints not present in the data.\n"
        "- If the data is thin, say so. Do not invent details to fill space.\n"
        "\n"
        "**Input Data Analysis:**\n"
        "- **Connect the Dots**: If users hate pricing AND support, say 'Users feel abandoned and overcharged'.\n"
        "- **Identify Consensus**: If 5 users say the UI is slow, say 'Consensus: UI performance is a major blocker'.\n"
        "- **Detect Nuance**: If users say 'great features but terrible support', capture that tension.\n"
        "- **Call Out Manipulation**: If you see suspicious patterns (repetitive glowing reviews, marketing speak, low-effort hype), CALL IT OUT explicitly.\n"
        "- **No Quote-Dumps**: Do NOT paste long raw snippets into summary bullets. Paraphrase insights; keep quotes short (<= 120 chars) and ONLY in top_evidence.\n"
        "\n"
        "**Generate a JSON response with this EXACT structure:**\n"
        "{\n"
        "  \"executive_summary\": \"...\",\n"
        "  \"aspect_summaries\": [ ... ],\n"
        "  \"highlights\": { ... }\n"
        "}\n"
        "\n"
        "**Requirements for 'executive_summary':**\n"
        "Write 3-4 structured paragraphs using Markdown:\n"
        "1. **The Verdict**: A decisive, bold judgment on product health. (e.g., 'Winning on features but losing on trust').\n"
        "2. **The Narrative**: What is the main story users are telling? Synthesize their voice. (e.g., 'While power users love the new export feature, the general base is revolting against the price hike. The community feels ignored.').\n"
        "3. **The Risks**: Flag any 'Water Army' (astroturfing) activity or severe reputation risks.\n"
        "4. **Strategic Recommendation**: One specific, high-impact fix.\n"
        "\n"
        "**Requirements for 'aspect_summaries':**\n"
        "- 'actionability': 'High' (urgent fix), 'Medium' (improve), 'Low' (monitor).\n"
        "- 'summary_bullets': 2-3 synthesized insights (what happened + why it matters + suggested fix direction). NO raw HTML.\n"
        "   - BAD: 'Users complained about bugs.'\n"
        "   - GOOD: 'Android users report app crashes on startup (Error 503) after v2.1 update.'\n"
        "   - GOOD: 'Users praise the new dark mode but find the contrast too low.'\n"
        "- 'sentiment_label': 'positive', 'negative', or 'neutral'.\n"
        "- 'top_evidence': 1-2 SHORT quotes (<=120 chars) + permalink. If you do not have a relevant quote, leave it empty.\n"
        "\n"
        f"Context: {json.dumps(context)}\n"
        f"Evidence: {json.dumps(evidence)}\n"
    )


def _validator_prompt(summary: Dict[str, Any], evidence: List[Dict[str, Any]]) -> str:
    return (
        "Validate that every bullet is supported by evidence snippets. "
        "Remove unsupported bullets. Output strict JSON only.\n"
        f"Summary: {json.dumps(summary)}\n"
        f"Evidence: {json.dumps(evidence)}\n"
    )


def _classification_prompt(texts: List[str], product_name: str) -> str:
    return (
        "You are an expert Reddit data analyst. Classify the following Reddit comments for a dashboard about "
        f"the product '{product_name}'.\n"
        "For each comment, determine:\n"
        "1. relevance: Is this comment discussing the product or relevant competitor/industry topics? (true/false)\n"
        "2. sentiment_label: positive, negative, neutral, or mixed.\n"
        "3. sentiment_score: float from -1.0 (most negative) to 1.0 (most positive).\n"
        "4. aspect_tags: list of aspects discussed (e.g., pricing, features, support, reliability, ux, integration, performance, security).\n"
        "5. user_type: current_customer, former_customer, evaluating, competitor_user, or unknown.\n"
        "6. credibility_score: float 0.0-1.0 (based on specificity, detail, balance).\n"
        "\n"
        f"Comments:\n{json.dumps(texts)}\n"
        "\n"
        "Return a JSON list of objects with these keys, in the same order as input."
    )


def batch_classify_comments(texts: List[str], product_name: str) -> List[Dict[str, Any]]:
    # Split into smaller batches to avoid token limits
    # Larger batches reduce API calls and rate-limit risk.
    BATCH_SIZE = 20
    results = []
    
    for i in range(0, len(texts), BATCH_SIZE):
        batch = texts[i : i + BATCH_SIZE]
        prompt = _classification_prompt(batch, product_name)
        raw = _llm_call(prompt)

        # Stop hammering the API if we hit rate limits.
        if raw.startswith("Error:") and "429" in raw:
            logger.warning("Stopping classification early due to rate limit.")
            results.extend([{} for _ in batch])
            # Fill remaining batches with empty objects to preserve alignment
            remaining = len(texts) - (i + len(batch))
            if remaining > 0:
                results.extend([{} for _ in range(remaining)])
            break
        
        try:
            batch_results = json.loads(raw)
            # Ensure we got a list back
            if isinstance(batch_results, list):
                results.extend(batch_results)
            else:
                # If LLM returned a dict wrapper, try to extract the list
                # Gemini often returns just the list if asked, but sometimes wraps it
                results.extend(batch_results if isinstance(batch_results, list) else [])
        except Exception as e:
            logger.error(f"Failed to parse classification JSON: {e}")
            # Fill with blanks to maintain index alignment if possible, or just skip
            results.extend([{} for _ in batch])
            
    return results


def filter_relevance_for_mode(
    texts: List[str],
    *,
    product_name: str,
    competitor_names: List[str],
    mode: str,
    target_competitor: str | None,
) -> List[bool]:
    """
    LLM-based relevance filter to keep only comments relevant to a selected mode.
    Returns a boolean list aligned with `texts`.
    """
    if not texts:
        return []

    # Keep request count bounded.
    BATCH_SIZE = 25

    def _prompt(batch: List[str]) -> str:
        return (
            "You are a strict relevance filter for Reddit comments.\n"
            "Return JSON ONLY: an array of booleans, one per comment, same order.\n"
            "\n"
            f"Product: {product_name}\n"
            f"Competitors: {json.dumps(competitor_names)}\n"
            f"Mode: {mode}\n"
            f"Target competitor (optional): {target_competitor}\n"
            "\n"
            "Relevance rules:\n"
            "- mode=general_overview: keep anything relevant to the product OR competitors OR the market/category; remove pure off-topic.\n"
            "- mode=product_reviews: keep comments that discuss the product or direct user experience with it.\n"
            "- mode=competitor_comparison: keep comments that discuss the target competitor OR compare competitor(s) vs product.\n"
            "- mode=market_discussion: keep comments about the category/market trends, alternatives, positioning, buying criteria.\n"
            "- Remove memes, generic Reddit chatter, unrelated topics.\n"
            "\n"
            f"Comments: {json.dumps(batch)}\n"
        )

    keep: List[bool] = []
    for i in range(0, len(texts), BATCH_SIZE):
        batch = texts[i : i + BATCH_SIZE]
        raw = _llm_call(_prompt(batch))
        if not raw or raw.startswith("Error:"):
            # Fail open (keep everything) to avoid empty dashboards on transient issues.
            keep.extend([True for _ in batch])
            continue
        try:
            cleaned = raw.replace("```json", "").replace("```", "").strip()
            arr = json.loads(cleaned)
            if isinstance(arr, list) and len(arr) == len(batch):
                keep.extend([bool(x) for x in arr])
            else:
                keep.extend([True for _ in batch])
        except Exception:
            keep.extend([True for _ in batch])
    return keep


def summarize_with_llm(
    context: Dict[str, Any],
    evidence: List[Dict[str, Any]],
    fewshot: List[Dict[str, Any]],
) -> Dict[str, Any]:
    # Simplify context for LLM to reduce token count and potential confusion
    minified_evidence = []
    for item in evidence[:35]:  # Limit to top 35 items to ensure we fit in context window and don't overwhelm
        minified_evidence.append({
            "snippet": item.get("snippet"),
            "sentiment": item.get("sentiment_label"),
            "aspects": item.get("aspect_tags"),
            "credibility": item.get("credibility_score"),
        })

    prompt = _build_prompt(context, minified_evidence, fewshot)
    raw = _llm_call(prompt)
    if not raw:
        print("LLM Summary generation failed: No response")
        return {}
    if raw.startswith("Error:"):
        print(f"LLM Summary generation failed: {raw}")
        # Return a partial object so heuristic can append the error message
        return {"error": raw}
    try:
        # Clean potential markdown code blocks if the LLM adds them
        cleaned = raw.replace("```json", "").replace("```", "").strip()
        summary = json.loads(cleaned)

        if not isinstance(summary, dict):
            return {"error": "Error: LLM returned non-JSON-object summary."}
        if "executive_summary" not in summary:
            return {"error": "Error: LLM summary missing 'executive_summary' field."}
        
        # Optional: Validate with another call (skipped for speed in this hackathon context 
        # unless accuracy is critical, but the user complained about 'static' summaries, 
        # so getting *any* dynamic LLM output is the priority).
        # validator = _llm_call(_validator_prompt(summary, evidence))
        # if validator: ...
        
        return summary
    except Exception as e:
        head = (raw or "")[:240].replace("\n", "\\n")
        msg = f"Error: LLM output JSON parse failed ({type(e).__name__}: {e}). Raw head: {head}"
        print(msg)
        return {"error": msg}


def summarize_heuristic(evidence: List[Dict[str, Any]], llm_error: str = None) -> Dict[str, Any]:
    if not evidence:
        return {
            "executive_summary": "No evidence found matching criteria.",
            "aspect_summaries": [],
            "highlights": {"what_users_like": [], "what_users_dislike": [], "open_questions": []},
        }
    
    aspect_stats = {}
    sentiment_counts = {"positive": 0, "negative": 0, "neutral": 0, "mixed": 0}
    
    for item in evidence:
        score = item.get("sentiment_score", 0.0)
        sent = item.get("sentiment_label", "neutral")
        sentiment_counts[sent] = sentiment_counts.get(sent, 0) + 1
        
        for aspect in item.get("aspect_tags", []):
            if aspect not in aspect_stats:
                aspect_stats[aspect] = {"count": 0, "total_score": 0.0, "items": []}
            aspect_stats[aspect]["count"] += 1
            aspect_stats[aspect]["total_score"] += score
            aspect_stats[aspect]["items"].append(item)

    # Sort aspects by count
    sorted_aspects = sorted(aspect_stats.items(), key=lambda x: x[1]["count"], reverse=True)[:4]
    
    aspect_summaries = []
    summary_parts = []
    
    # Track LLM failure reason if possible
    error_prefix = ""
    # We could inspect logs or state, but here we just focus on making the output rich.

    for aspect, stats in sorted_aspects:
        avg_score = stats["total_score"] / stats["count"]
        
        # Determine descriptive adjective
        if avg_score > 0.4: descriptor = "**Highly Praised**"
        elif avg_score > 0.1: descriptor = "**Positive**"
        elif avg_score < -0.4: descriptor = "**Heavily Criticized**"
        elif avg_score < -0.1: descriptor = "**Negative**"
        else: descriptor = "**Controversial**"
        
        summary_parts.append(f"{aspect} ({descriptor})")
        
        # Extract top items for "Why"
        # Find most positive and most negative item in this aspect
        items = stats["items"]
        most_pos = max(items, key=lambda x: x.get("sentiment_score", 0))
        most_neg = min(items, key=lambda x: x.get("sentiment_score", 0))
        
        bullets = [
            f"Volume: {stats['count']} comments.",
            f"Consensus: {descriptor.replace('**', '')}."
        ]
        
        # Add "Why" - direct user quotes
        if most_pos.get("sentiment_score", 0) > 0.2:
            snippet = most_pos.get("snippet", "")[:150] + "..."
            bullets.append(f"Positive driver (example): \"{snippet}\"")
            
        if most_neg.get("sentiment_score", 0) < -0.2:
            snippet = most_neg.get("snippet", "")[:150] + "..."
            bullets.append(f"Negative driver (example): \"{snippet}\"")
        
        # Fallback if strictly neutral
        if len(bullets) == 2 and items:
             snippet = items[0].get("snippet", "")[:150] + "..."
             bullets.append(f"Example (neutral): \"{snippet}\"")

        aspect_summaries.append({
            "aspect": aspect,
            "sentiment_label": "positive" if avg_score > 0 else ("negative" if avg_score < 0 else "neutral"),
            "sentiment_score": avg_score,
            "actionability": "High" if avg_score < -0.2 else "Medium",
            "summary_bullets": bullets,
            "top_evidence": [{
                "quote": most_neg.get("snippet", "")[:200], # Prioritize negative for evidence link
                "permalink": most_neg.get("permalink"),
                "doc_id": most_neg.get("doc_id")
            }]
        })

    # Construct specific executive summary
    dominant_sentiment = max(sentiment_counts.items(), key=lambda x: x[1])[0]
    total_comments = len(evidence)
    
    if total_comments < 5:
        # Low data warning
        summary_text = (
            f"**⚠️ Low Data Warning**: Only {total_comments} relevant comments found. "
            "The insights below may not be representative.\n\n"
            f"**Current Verdict**: Initial data suggests a **{dominant_sentiment}** trend. "
            "Try clicking 'Build/Update Evidence' to fetch more data, or loosen your filters."
        )
    elif summary_parts:
        drivers_text = ", ".join(summary_parts)
        
        # Make the fallback status extremely obvious
        if llm_error:
            summary_text = (
                f"### ⚠️ AI Connection Failed: {llm_error}\n"
                f"**Showing heuristic fallback analysis instead.**\n\n"
                f"**The Verdict**: Based on {total_comments} comments, the sentiment is predominantly **{dominant_sentiment}**. "
                f"Discussion is driven by {drivers_text}.\n\n"
                f"**Key Drivers**: Users are focusing heavily on these areas. "
                "Check the 'High' actionability items below for immediate pain points."
            )
        else:
             summary_text = (
                f"**The Verdict**: Based on {total_comments} comments, the sentiment is predominantly **{dominant_sentiment}**. "
                f"Discussion is driven by {drivers_text}.\n\n"
                f"**Key Drivers**: Users are focusing heavily on these areas. "
                "Check the 'High' actionability items below for immediate pain points."
            )
    else:
        summary_text = f"Analysis of {total_comments} comments shows a {dominant_sentiment} trend, but specific aspects are undefined."

    return {
        "executive_summary": summary_text,
        "aspect_summaries": aspect_summaries,
        "highlights": {
            "what_users_like": [],
            "what_users_dislike": [],
            "open_questions": [],
        },
    }
