from typing import Dict, List, Tuple

from app.services.labeling import manipulation_score, specificity_score


def compute_consistency_score(sentiment_scores: List[float], score: float) -> float:
    if not sentiment_scores:
        return 0.5
    avg = sum(sentiment_scores) / len(sentiment_scores)
    diff = abs(score - avg)
    return max(0.0, 1.0 - diff / 1.2)


def credibility_score(
    specificity: float,
    manipulation: float,
    consistency: float,
    behavioral_risk: float = 0.0,
) -> float:
    raw = 0.5 + 0.35 * specificity + 0.20 * consistency - 0.45 * manipulation - 0.15 * behavioral_risk
    return max(0.0, min(1.0, raw))


def manipulation_risk_bucket(risk_score: float) -> str:
    if risk_score >= 0.70:
        return "low"
    if risk_score >= 0.40:
        return "medium"
    return "high"


def apply_trust_lens(
    min_credibility_score: float,
    manipulation_risk_max: str,
    strictness: str,
) -> Tuple[float, str]:
    if strictness == "lenient":
        base = (0.3, "high")
    elif strictness == "strict":
        base = (0.7, "low")
    else:
        base = (0.5, "medium")

    final_min = min_credibility_score if min_credibility_score > 0 else base[0]
    final_risk = manipulation_risk_max if manipulation_risk_max != "high" else base[1]
    return final_min, final_risk


def label_trust_fields(
    item: Dict[str, str],
    sentiment_score: float,
    aspect_sentiment_scores: Dict[str, List[float]],
) -> Tuple[float, str]:
    specificity = specificity_score(item.get("text", ""))
    manipulation = manipulation_score(item.get("text", ""))
    aspects = item.get("aspect_tags", ["other"])
    scores = []
    for aspect in aspects:
        scores.extend(aspect_sentiment_scores.get(aspect, []))
    consistency = compute_consistency_score(scores, sentiment_score)
    credibility = credibility_score(specificity, manipulation, consistency, 0.0)
    risk = manipulation_risk_bucket(1.0 - manipulation)
    return credibility, risk
